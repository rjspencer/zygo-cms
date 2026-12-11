use crate::auth_required;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::Mutex;
use worker::{Request, Response, Result, RouteContext};
use zygo_core::db;
use zygo_core::email::{
    build_test_email, is_valid_email, resolve_email_status, send_outbound_email,
};
use zygo_core::error::AppError;

const EMAIL_RATE_LIMIT_MAX: u32 = 10;
const EMAIL_RATE_LIMIT_WINDOW_MS: u64 = 600_000; // 10 minutes

static EMAIL_RATE_LIMITER: Mutex<Option<HashMap<String, (u32, u64)>>> = Mutex::new(None);

fn current_time_millis() -> u64 {
    #[cfg(target_arch = "wasm32")]
    {
        worker::Date::now().as_millis()
    }
    #[cfg(not(target_arch = "wasm32"))]
    {
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_millis() as u64)
            .unwrap_or(0)
    }
}

/// Checks and increments the per-user email send rate limit (max 10 requests per 10 minutes).
pub fn check_email_rate_limit(key: &str) -> bool {
    check_email_rate_limit_at(key, current_time_millis())
}

/// Deterministic helper for testing rate-limit windows without sleeping.
pub fn check_email_rate_limit_at(key: &str, now_ms: u64) -> bool {
    let mut guard = EMAIL_RATE_LIMITER
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner());
    let map = guard.get_or_insert_with(HashMap::new);

    if map.len() > 1000 {
        map.retain(|_, (_, expiry)| *expiry > now_ms);
    }

    if let Some((count, expiry)) = map.get_mut(key) {
        if *expiry > now_ms {
            if *count >= EMAIL_RATE_LIMIT_MAX {
                return false;
            }
            *count += 1;
        } else {
            *count = 1;
            *expiry = now_ms.saturating_add(EMAIL_RATE_LIMIT_WINDOW_MS);
        }
    } else {
        map.insert(
            key.to_string(),
            (1, now_ms.saturating_add(EMAIL_RATE_LIMIT_WINDOW_MS)),
        );
    }

    true
}

#[cfg(test)]
pub fn reset_email_rate_limiter() {
    let mut guard = EMAIL_RATE_LIMITER
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner());
    if let Some(map) = guard.as_mut() {
        map.clear();
    }
}

#[derive(Debug, Deserialize, Default)]
#[serde(default)]
pub struct SendTestEmailRequest {
    pub to: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct SendTestEmailResponse {
    pub success: bool,
    pub to: String,
    pub transport: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub message_id: Option<String>,
}

pub fn resolve_test_recipient(
    requested_to: Option<&str>,
    user_email: Option<&str>,
) -> std::result::Result<String, &'static str> {
    let candidate = requested_to
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .or_else(|| user_email.map(str::trim).filter(|s| !s.is_empty()))
        .ok_or("A recipient email address is required")?;

    if !is_valid_email(candidate) {
        return Err("Invalid recipient email address");
    }

    Ok(candidate.to_string())
}

/// GET /api/admin/email/status
pub async fn get_email_status(req: Request, ctx: RouteContext<()>) -> Result<Response> {
    let _user = auth_required!(&req, ctx);
    if _user.role != "admin" {
        return AppError::Forbidden("Admin role required".into()).to_response();
    }

    let db = ctx.env.d1("DB")?;
    let settings = db::setting::get_settings_map(&db).await.unwrap_or_default();
    let status = resolve_email_status(&ctx.env, &settings);

    crate::utils::json_response(&status)
}

/// POST /api/admin/email/test
pub async fn send_test_email(mut req: Request, ctx: RouteContext<()>) -> Result<Response> {
    let _user = auth_required!(&req, ctx);
    if _user.role != "admin" {
        return AppError::Forbidden("Admin role required".into()).to_response();
    }

    let rate_key = format!("user:{}", _user.id);
    if !check_email_rate_limit(&rate_key) {
        return AppError::TooManyRequests(
            "Too many email requests. Please wait a few minutes before trying again.".into(),
        )
        .to_response();
    }

    let body_text = req.text().await.unwrap_or_default();
    let payload: SendTestEmailRequest = if body_text.trim().is_empty() {
        SendTestEmailRequest::default()
    } else {
        match serde_json::from_str(&body_text) {
            Ok(p) => p,
            Err(_) => return AppError::BadRequest("Invalid JSON body".into()).to_response(),
        }
    };

    let recipient = match resolve_test_recipient(payload.to.as_deref(), _user.email.as_deref()) {
        Ok(addr) => addr,
        Err(msg) => return AppError::BadRequest(msg.into()).to_response(),
    };

    let db = ctx.env.d1("DB")?;
    let settings = db::setting::get_settings_map(&db).await.unwrap_or_default();
    let status = resolve_email_status(&ctx.env, &settings);

    if !status.configured {
        return AppError::BadRequest(
            "Email sender is not configured. Set a valid From Email Address and configure either the Cloudflare Email binding or Account ID + API Token."
                .into(),
        )
        .to_response();
    }

    let site_title = settings
        .get("site_title")
        .map(|s| s.trim())
        .filter(|s| !s.is_empty())
        .unwrap_or("Zygo CMS");

    let outbound = build_test_email(site_title, &recipient, &status.transport);
    let outcome = send_outbound_email(&ctx.env, &settings, &outbound).await;

    if outcome.sent {
        let resp = SendTestEmailResponse {
            success: true,
            to: recipient,
            transport: outcome.transport.unwrap_or(status.transport),
            message_id: outcome.message_id,
        };
        crate::utils::json_response(&resp)
    } else {
        let err_msg = outcome
            .error
            .unwrap_or_else(|| "Failed to send test email".to_string());
        Ok(Response::from_json(&serde_json::json!({
            "error": err_msg
        }))?
        .with_status(502))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_email_rate_limiter_allows_ten_blocks_eleventh_and_resets() {
        reset_email_rate_limiter();
        let base_time = 1_000_000u64;
        let user_key = "user:42";

        for i in 1..=10 {
            assert!(
                check_email_rate_limit_at(user_key, base_time + i),
                "Request {} should be allowed",
                i
            );
        }

        // 11th request within the 10-minute window must be blocked
        assert!(!check_email_rate_limit_at(user_key, base_time + 11));

        // Different user is unaffected
        assert!(check_email_rate_limit_at("user:99", base_time + 11));

        // After window expires, requests are allowed again
        assert!(check_email_rate_limit_at(
            user_key,
            base_time + EMAIL_RATE_LIMIT_WINDOW_MS + 100
        ));
    }

    #[test]
    fn test_resolve_test_recipient() {
        assert_eq!(
            resolve_test_recipient(Some("test@example.com"), Some("admin@example.com")).unwrap(),
            "test@example.com"
        );
        assert_eq!(
            resolve_test_recipient(None, Some("admin@example.com")).unwrap(),
            "admin@example.com"
        );
        assert_eq!(
            resolve_test_recipient(Some("   "), Some("admin@example.com")).unwrap(),
            "admin@example.com"
        );
        assert!(resolve_test_recipient(Some("not-an-email"), Some("admin@example.com")).is_err());
        assert!(resolve_test_recipient(None, None).is_err());
    }
}
