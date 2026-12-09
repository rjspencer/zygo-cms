use crate::auth_required;
use serde::{Deserialize, Serialize};
use worker::wasm_bindgen::JsValue;
use worker::{Request, Response, Result, RouteContext};
use zygo_core::db;
use zygo_core::email::{
    build_invite_email, is_valid_email, resolve_email_status, send_outbound_email,
    EmailDeliveryOutcome, InviteEmailParams,
};
use zygo_core::error::AppError;
use zygo_core::models::{validate_user_role, User};

/// Resolves the admin dashboard login URL for user invitation emails.
pub fn resolve_admin_url(
    req_origin: Option<&str>,
    canonical_origin: Option<&str>,
    admin_sub: &str,
    is_dev: bool,
) -> String {
    let sub = if admin_sub.trim().is_empty() {
        "admin"
    } else {
        admin_sub.trim()
    };

    if let Some(origin) = req_origin.map(str::trim).filter(|s| !s.is_empty()) {
        if let Ok(parsed) = worker::Url::parse(origin) {
            if matches!(parsed.scheme(), "http" | "https") {
                if let Some(host) = parsed.host_str() {
                    let port_part = parsed.port().map(|p| format!(":{}", p)).unwrap_or_default();
                    return format!("{}://{}{}/admin", parsed.scheme(), host, port_part);
                }
            }
        }
    }

    if let Some(canonical) = canonical_origin.map(str::trim).filter(|s| !s.is_empty()) {
        if let Ok(parsed) = worker::Url::parse(canonical) {
            if matches!(parsed.scheme(), "http" | "https") {
                if let Some(host) = parsed.host_str() {
                    let is_local_or_ip = host == "localhost" || host.parse::<std::net::IpAddr>().is_ok();
                    let port_part = parsed.port().map(|p| format!(":{}", p)).unwrap_or_default();
                    if is_local_or_ip {
                        return format!("{}://{}{}/admin", parsed.scheme(), host, port_part);
                    }
                    let root_host = host.strip_prefix("www.").unwrap_or(host);
                    let admin_prefix = format!("{}.", sub);
                    let target_host = if root_host.starts_with(&admin_prefix) {
                        root_host.to_string()
                    } else {
                        format!("{}.{}", sub, root_host)
                    };
                    return format!("{}://{}{}/admin", parsed.scheme(), target_host, port_part);
                }
            }
        }
    }

    if is_dev {
        "http://localhost:5173/admin".to_string()
    } else {
        "/admin".to_string()
    }
}

/// Resolves and validates the role for user creation, defaulting omitted or empty input to `"author"`.
pub fn resolve_and_validate_create_role(role: Option<String>) -> std::result::Result<String, String> {
    match role.filter(|s| !s.trim().is_empty()) {
        Some(r) => validate_user_role(&r),
        None => Ok("author".to_string()),
    }
}

/// Resolves and validates the role for user updates, preserving `existing_role` when omitted or empty.
pub fn resolve_and_validate_update_role(
    role: Option<String>,
    existing_role: &str,
) -> std::result::Result<String, String> {
    match role.filter(|s| !s.trim().is_empty()) {
        Some(r) => validate_user_role(&r),
        None => Ok(existing_role.to_string()),
    }
}

fn opt_js(val: &Option<String>) -> JsValue {
    val.as_deref().map(JsValue::from).unwrap_or_else(JsValue::null)
}

#[derive(Debug, Deserialize)]
#[serde(default)]
pub struct CreateUserRequest {
    pub email: Option<String>,
    pub display_name: Option<String>,
    pub role: Option<String>,
    pub auth_provider_id: Option<String>,
    pub bio: Option<String>,
    pub website: Option<String>,
    pub avatar_url: Option<String>,
    pub send_invite: Option<bool>,
}

impl Default for CreateUserRequest {
    fn default() -> Self {
        Self {
            email: None,
            display_name: None,
            role: None,
            auth_provider_id: None,
            bio: None,
            website: None,
            avatar_url: None,
            send_invite: None,
        }
    }
}

#[derive(Debug, Serialize)]
pub struct CreateUserResponse {
    #[serde(flatten)]
    pub user: User,
    pub invite_email: EmailDeliveryOutcome,
}

#[derive(Debug, Deserialize)]
#[serde(default)]
pub struct UpdateUserRequest {
    pub role: Option<String>,
    pub display_name: Option<String>,
    pub bio: Option<String>,
    pub website: Option<String>,
    pub avatar_url: Option<String>,
}

impl Default for UpdateUserRequest {
    fn default() -> Self {
        Self {
            role: None,
            display_name: None,
            bio: None,
            website: None,
            avatar_url: None,
        }
    }
}

const USER_COLUMNS: &str = "id, auth_provider_id, email, display_name, role, created_at, updated_at, deleted_at, bio, website, avatar_url";

/// GET /api/admin/users
pub async fn list_users(req: Request, ctx: RouteContext<()>) -> Result<Response> {
    let _user = auth_required!(&req, ctx);
    if _user.role != "admin" {
        return AppError::Unauthorized("Admin role required".into()).to_response();
    }

    let db = ctx.env.d1("DB")?;
    let query = format!("SELECT {} FROM users ORDER BY id ASC", USER_COLUMNS);
    let statement = db.prepare(&query);
    let result = statement.all().await?;
    let users = result.results::<User>()?;

    crate::utils::json_response(&users)
}

/// POST /api/admin/users
pub async fn create_user(mut req: Request, ctx: RouteContext<()>) -> Result<Response> {
    let _user = auth_required!(&req, ctx);
    if _user.role != "admin" {
        return AppError::Unauthorized("Admin role required".into()).to_response();
    }

    let payload = match req.json::<CreateUserRequest>().await {
        Ok(p) => p,
        Err(_) => return AppError::BadRequest("Invalid JSON body".into()).to_response(),
    };

    let email = match payload.email {
        Some(ref e) if !e.trim().is_empty() => e.trim().to_string(),
        _ => return AppError::BadRequest("Email is required".into()).to_response(),
    };

    let auth_provider_id = payload
        .auth_provider_id
        .filter(|s| !s.trim().is_empty())
        .unwrap_or_else(|| email.clone());

    let role = match resolve_and_validate_create_role(payload.role) {
        Ok(r) => r,
        Err(msg) => return AppError::BadRequest(msg).to_response(),
    };

    let display_name = payload
        .display_name
        .filter(|s| !s.trim().is_empty())
        .or_else(|| email.split('@').next().map(|s| s.to_string()));

    let db = ctx.env.d1("DB")?;

    let check_query = format!("SELECT {} FROM users WHERE email = ?1 OR auth_provider_id = ?2", USER_COLUMNS);
    let existing = db
        .prepare(&check_query)
        .bind(&[opt_js(&Some(email.clone())), auth_provider_id.as_str().into()])?
        .first::<User>(None)
        .await?;

    if existing.is_some() {
        return AppError::BadRequest("A user with this email or auth provider ID already exists".into()).to_response();
    }

    let should_send_invite = payload.send_invite.unwrap_or(true);

    let insert_query = format!(
        "INSERT INTO users (auth_provider_id, email, display_name, role, bio, website, avatar_url) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7) RETURNING {}",
        USER_COLUMNS
    );

    let statement = db.prepare(&insert_query);
    let created = statement
        .bind(&[
            auth_provider_id.into(),
            opt_js(&Some(email.clone())),
            opt_js(&display_name),
            role.into(),
            opt_js(&payload.bio),
            opt_js(&payload.website),
            opt_js(&payload.avatar_url),
        ])?
        .first::<User>(None)
        .await?;

    let Some(user) = created else {
        return AppError::ServerError("Failed to create user".into()).to_response();
    };

    let invite_email = if should_send_invite {
        let settings = db::setting::get_settings_map(&db).await.unwrap_or_default();
        let status = resolve_email_status(&ctx.env, &settings);

        if status.enabled && status.configured && is_valid_email(&email) {
            let req_origin = req.headers().get("Origin").ok().flatten();
            let canonical_origin = crate::handlers::api::resolve_canonical_origin(&req, &ctx.env, &db)
                .await
                .ok();
            let admin_sub = ctx
                .env
                .var("ADMIN_SUBDOMAIN")
                .ok()
                .map(|v| v.to_string())
                .unwrap_or_else(|| "admin".to_string());
            let is_dev = ctx
                .env
                .var("ENVIRONMENT")
                .map(|v| v.to_string() == "dev")
                .unwrap_or(false);

            let admin_url = resolve_admin_url(
                req_origin.as_deref(),
                canonical_origin.as_deref(),
                &admin_sub,
                is_dev,
            );
            let site_title = settings
                .get("site_title")
                .map(|s| s.trim().to_string())
                .filter(|s| !s.is_empty())
                .unwrap_or_else(|| "Zygo CMS".to_string());

            let outbound = build_invite_email(&InviteEmailParams {
                recipient_email: email.clone(),
                display_name: user.display_name.clone(),
                role: user.role.clone(),
                site_title,
                admin_url,
                invited_by: _user.display_name.clone().or_else(|| _user.email.clone()),
            });

            let outcome = send_outbound_email(&ctx.env, &settings, &outbound).await;
            if !outcome.sent {
                worker::console_error!(
                    "create_user: invite email dispatch failed for user {}: {}",
                    user.id,
                    outcome.error.as_deref().unwrap_or("unknown error")
                );
            }
            outcome
        } else {
            EmailDeliveryOutcome {
                attempted: false,
                sent: false,
                transport: None,
                message_id: None,
                error: None,
            }
        }
    } else {
        EmailDeliveryOutcome {
            attempted: false,
            sent: false,
            transport: None,
            message_id: None,
            error: None,
        }
    };

    crate::utils::json_response(&CreateUserResponse { user, invite_email })
}

/// POST /api/admin/users/:id/resend-invite
pub async fn resend_invite(req: Request, ctx: RouteContext<()>) -> Result<Response> {
    let _user = auth_required!(&req, ctx);
    if _user.role != "admin" {
        return AppError::Forbidden("Admin role required".into()).to_response();
    }

    let rate_key = format!("user:{}", _user.id);
    if !crate::handlers::email::check_email_rate_limit(&rate_key) {
        return AppError::TooManyRequests(
            "Too many email requests. Please wait a few minutes before trying again.".into(),
        )
        .to_response();
    }

    let id = match ctx.param("id") {
        Some(id) => id,
        None => return AppError::BadRequest("Missing user id".into()).to_response(),
    };

    let db = ctx.env.d1("DB")?;
    let find_query = format!("SELECT {} FROM users WHERE id = ?1", USER_COLUMNS);
    let existing = db
        .prepare(&find_query)
        .bind(&[id.into()])?
        .first::<User>(None)
        .await?;

    let target_user = match existing {
        Some(u) if u.deleted_at.is_none() => u,
        _ => return AppError::NotFound.to_response(),
    };

    let target_email = match target_user
        .email
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
    {
        Some(e) if is_valid_email(e) => e.to_string(),
        Some(_) => return AppError::BadRequest("User has an invalid email address".into()).to_response(),
        None => return AppError::BadRequest("User does not have an email address".into()).to_response(),
    };

    let settings = db::setting::get_settings_map(&db).await.unwrap_or_default();
    let status = resolve_email_status(&ctx.env, &settings);

    if !status.configured {
        return AppError::BadRequest(
            "Email sender is not configured. Configure Cloudflare Email Service in Settings first."
                .into(),
        )
        .to_response();
    }

    let req_origin = req.headers().get("Origin").ok().flatten();
    let canonical_origin = crate::handlers::api::resolve_canonical_origin(&req, &ctx.env, &db)
        .await
        .ok();
    let admin_sub = ctx
        .env
        .var("ADMIN_SUBDOMAIN")
        .ok()
        .map(|v| v.to_string())
        .unwrap_or_else(|| "admin".to_string());
    let is_dev = ctx
        .env
        .var("ENVIRONMENT")
        .map(|v| v.to_string() == "dev")
        .unwrap_or(false);

    let admin_url = resolve_admin_url(
        req_origin.as_deref(),
        canonical_origin.as_deref(),
        &admin_sub,
        is_dev,
    );
    let site_title = settings
        .get("site_title")
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| "Zygo CMS".to_string());

    let outbound = build_invite_email(&InviteEmailParams {
        recipient_email: target_email.clone(),
        display_name: target_user.display_name.clone(),
        role: target_user.role.clone(),
        site_title,
        admin_url,
        invited_by: _user.display_name.clone().or_else(|| _user.email.clone()),
    });

    let outcome = send_outbound_email(&ctx.env, &settings, &outbound).await;

    if outcome.sent {
        crate::utils::json_response(&serde_json::json!({
            "success": true,
            "user_id": target_user.id,
            "email": target_email,
            "invite_email": outcome
        }))
    } else {
        let err_msg = outcome
            .error
            .clone()
            .unwrap_or_else(|| "Failed to send invite email".to_string());
        Ok(Response::from_json(&serde_json::json!({
            "error": err_msg,
            "invite_email": outcome
        }))?
        .with_status(502))
    }
}

/// PUT /api/admin/users/:id
pub async fn update_user(mut req: Request, ctx: RouteContext<()>) -> Result<Response> {
    let _user = auth_required!(&req, ctx);
    if _user.role != "admin" {
        return AppError::Unauthorized("Admin role required".into()).to_response();
    }

    let id = match ctx.param("id") {
        Some(id) => id,
        None => return AppError::BadRequest("Missing user id".into()).to_response(),
    };

    let payload = match req.json::<UpdateUserRequest>().await {
        Ok(p) => p,
        Err(_) => return AppError::BadRequest("Invalid JSON body".into()).to_response(),
    };

    let db = ctx.env.d1("DB")?;

    let find_query = format!("SELECT {} FROM users WHERE id = ?1", USER_COLUMNS);
    let existing = db
        .prepare(&find_query)
        .bind(&[id.into()])?
        .first::<User>(None)
        .await?;

    let existing = match existing {
        Some(u) => u,
        None => return AppError::NotFound.to_response(),
    };

    let role = match resolve_and_validate_update_role(payload.role, &existing.role) {
        Ok(r) => r,
        Err(msg) => return AppError::BadRequest(msg).to_response(),
    };

    let display_name = if let Some(d) = payload.display_name {
        if d.is_empty() { None } else { Some(d) }
    } else {
        existing.display_name
    };

    let bio = if let Some(b) = payload.bio {
        if b.is_empty() { None } else { Some(b) }
    } else {
        existing.bio
    };

    let website = if let Some(w) = payload.website {
        if w.is_empty() { None } else { Some(w) }
    } else {
        existing.website
    };

    let avatar_url = if let Some(a) = payload.avatar_url {
        if a.is_empty() { None } else { Some(a) }
    } else {
        existing.avatar_url
    };

    let update_query = format!(
        "UPDATE users SET role = ?1, display_name = ?2, bio = ?3, website = ?4, avatar_url = ?5, updated_at = CURRENT_TIMESTAMP WHERE id = ?6 RETURNING {}",
        USER_COLUMNS
    );

    let statement = db.prepare(&update_query);
    let updated = statement
        .bind(&[
            role.into(),
            opt_js(&display_name),
            opt_js(&bio),
            opt_js(&website),
            opt_js(&avatar_url),
            id.into(),
        ])?
        .first::<User>(None)
        .await?;

    match updated {
        Some(user) => crate::utils::json_response(&user),
        None => AppError::NotFound.to_response(),
    }
}

/// DELETE /api/admin/users/:id
pub async fn delete_user(req: Request, ctx: RouteContext<()>) -> Result<Response> {
    let _user = auth_required!(&req, ctx);
    if _user.role != "admin" {
        return AppError::Unauthorized("Admin role required".into()).to_response();
    }

    let id = match ctx.param("id") {
        Some(id) => id,
        None => return AppError::BadRequest("Missing user id".into()).to_response(),
    };

    let db = ctx.env.d1("DB")?;

    let find_query = format!("SELECT {} FROM users WHERE id = ?1", USER_COLUMNS);
    let existing = db
        .prepare(&find_query)
        .bind(&[id.into()])?
        .first::<User>(None)
        .await?;

    if existing.is_none() {
        return AppError::NotFound.to_response();
    }

    let update_query = "UPDATE users SET deleted_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = ?1";
    db.prepare(update_query).bind(&[id.into()])?.run().await?;

    crate::utils::json_response(&serde_json::json!({ "success": true }))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_resolve_and_validate_create_role() {
        assert_eq!(resolve_and_validate_create_role(None).unwrap(), "author");
        assert_eq!(
            resolve_and_validate_create_role(Some("  ".to_string())).unwrap(),
            "author"
        );
        assert_eq!(
            resolve_and_validate_create_role(Some("admin".to_string())).unwrap(),
            "admin"
        );
        assert_eq!(
            resolve_and_validate_create_role(Some(" Editor ".to_string())).unwrap(),
            "editor"
        );
        assert_eq!(
            resolve_and_validate_create_role(Some("author".to_string())).unwrap(),
            "author"
        );
        assert!(resolve_and_validate_create_role(Some("owner".to_string())).is_err());
    }

    #[test]
    fn test_resolve_and_validate_update_role() {
        assert_eq!(
            resolve_and_validate_update_role(None, "editor").unwrap(),
            "editor"
        );
        assert_eq!(
            resolve_and_validate_update_role(Some("   ".to_string()), "admin").unwrap(),
            "admin"
        );
        assert_eq!(
            resolve_and_validate_update_role(Some("editor".to_string()), "author").unwrap(),
            "editor"
        );
        assert_eq!(
            resolve_and_validate_update_role(Some(" ADMIN ".to_string()), "editor").unwrap(),
            "admin"
        );
        assert!(resolve_and_validate_update_role(Some("moderator".to_string()), "author").is_err());
    }

    #[test]
    fn test_resolve_admin_url() {
        assert_eq!(
            resolve_admin_url(
                Some("https://admin.example.com"),
                Some("https://www.example.com"),
                "admin",
                false
            ),
            "https://admin.example.com/admin"
        );
        assert_eq!(
            resolve_admin_url(Some("http://localhost:5173"), None, "admin", true),
            "http://localhost:5173/admin"
        );
        assert_eq!(
            resolve_admin_url(None, Some("https://www.example.com"), "admin", false),
            "https://admin.example.com/admin"
        );
        assert_eq!(
            resolve_admin_url(None, Some("https://example.com"), "cms", false),
            "https://cms.example.com/admin"
        );
        assert_eq!(
            resolve_admin_url(None, Some("https://admin.example.com"), "admin", false),
            "https://admin.example.com/admin"
        );
        assert_eq!(
            resolve_admin_url(None, None, "admin", true),
            "http://localhost:5173/admin"
        );
        assert_eq!(
            resolve_admin_url(None, None, "admin", false),
            "/admin"
        );
    }

    #[test]
    fn test_create_user_response_flattens_user_fields() {
        let resp = CreateUserResponse {
            user: User {
                id: 7,
                email: Some("new@example.com".to_string()),
                display_name: Some("New User".to_string()),
                role: "editor".to_string(),
                ..Default::default()
            },
            invite_email: EmailDeliveryOutcome {
                attempted: true,
                sent: true,
                transport: Some("binding".to_string()),
                message_id: Some("msg_1".to_string()),
                error: None,
            },
        };
        let json_val = serde_json::to_value(&resp).unwrap();
        assert_eq!(json_val["id"], 7);
        assert_eq!(json_val["email"], "new@example.com");
        assert_eq!(json_val["role"], "editor");
        assert_eq!(json_val["invite_email"]["attempted"], true);
        assert_eq!(json_val["invite_email"]["sent"], true);
        assert_eq!(json_val["invite_email"]["transport"], "binding");
    }
}
