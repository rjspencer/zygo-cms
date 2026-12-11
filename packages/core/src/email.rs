use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};
use worker::{EmailAddress, Env, Fetch, Headers, Method, Request, RequestInit, SendEmailBuilder};

pub const SETTING_EMAIL_ENABLED: &str = "email_enabled";
pub const SETTING_EMAIL_FROM_ADDRESS: &str = "email_from_address";
pub const SETTING_EMAIL_FROM_NAME: &str = "email_from_name";
pub const SETTING_EMAIL_CF_ACCOUNT_ID: &str = "email_cf_account_id";
pub const SETTING_EMAIL_API_KEY: &str = "email_api_key";
pub const SETTING_EMAIL_NOTIFY_SUBMISSIONS: &str = "email_notify_submissions";
pub const SETTING_EMAIL_NOTIFY_TO: &str = "email_notify_to";

pub const MAX_RECIPIENTS: usize = 10;
const MAX_EMAIL_LEN: usize = 254;
const MAX_LOCAL_LEN: usize = 64;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Default)]
#[serde(rename_all = "snake_case")]
pub enum EmailTransportKind {
    Binding,
    RestApi,
    #[default]
    None,
}

impl EmailTransportKind {
    pub fn as_str(&self) -> &'static str {
        match self {
            EmailTransportKind::Binding => "binding",
            EmailTransportKind::RestApi => "rest_api",
            EmailTransportKind::None => "none",
        }
    }
}

impl std::fmt::Display for EmailTransportKind {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str(self.as_str())
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq, Default)]
#[serde(default)]
pub struct EmailConfigStatus {
    pub enabled: bool,
    pub configured: bool,
    pub transport: String,
    pub has_binding: bool,
    pub has_api_key: bool,
    pub api_key_source: String,
    pub has_account_id: bool,
    pub account_id_source: String,
    pub from_address: String,
    pub from_name: String,
    pub notify_submissions: bool,
    pub notify_to: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq, Default)]
#[serde(default)]
pub struct EmailDeliveryOutcome {
    pub attempted: bool,
    pub sent: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub transport: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub message_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq, Default)]
#[serde(default)]
pub struct OutboundEmail {
    pub to: Vec<String>,
    pub subject: String,
    pub text: String,
    pub html: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub reply_to: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq, Default)]
#[serde(default)]
pub struct InviteEmailParams {
    pub recipient_email: String,
    pub display_name: Option<String>,
    pub role: String,
    pub site_title: String,
    pub admin_url: String,
    pub invited_by: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq, Default)]
#[serde(default)]
pub struct SubmissionEmailParams {
    pub recipients: Vec<String>,
    pub site_title: String,
    pub form_name: String,
    pub page_path: Option<String>,
    pub sender_name: Option<String>,
    pub sender_email: String,
    pub subject: Option<String>,
    pub message: Option<String>,
    pub metadata_json: Option<String>,
    pub submissions_url: Option<String>,
}

/// Returns true if a secret setting value is a masked UI placeholder (e.g. `"••••••••"`).
pub fn is_masked_placeholder(val: &str) -> bool {
    let s = val.trim();
    s == "••••••••" || s == "********" || (!s.is_empty() && s.chars().all(|c| c == '•' || c == '*'))
}

/// Validates an email address format strictly (rejects whitespace, CR/LF, control chars, invalid domain).
pub fn is_valid_email(email: &str) -> bool {
    if email.is_empty() || email.len() > MAX_EMAIL_LEN {
        return false;
    }
    if email
        .chars()
        .any(|c| c.is_whitespace() || c.is_control() || matches!(c, '<' | '>' | ',' | ';' | '"' | '\\'))
    {
        return false;
    }

    let mut parts = email.split('@');
    let Some(local) = parts.next() else {
        return false;
    };
    let Some(domain) = parts.next() else {
        return false;
    };
    if parts.next().is_some() {
        return false;
    }

    if local.is_empty() || local.len() > MAX_LOCAL_LEN {
        return false;
    }
    if local.starts_with('.') || local.ends_with('.') || local.contains("..") {
        return false;
    }

    if domain.is_empty() || !domain.contains('.') || domain.starts_with('.') || domain.ends_with('.') || domain.contains("..") {
        return false;
    }

    let labels: Vec<&str> = domain.split('.').collect();
    if labels.len() < 2 {
        return false;
    }
    for label in &labels {
        if label.is_empty() || label.len() > 63 || label.starts_with('-') || label.ends_with('-') {
            return false;
        }
        if !label.chars().all(|c| c.is_ascii_alphanumeric() || c == '-') {
            return false;
        }
    }
    if labels.last().map(|tld| tld.len() < 2).unwrap_or(true) {
        return false;
    }

    true
}

/// Parses a comma- or semicolon-separated list of recipient email addresses.
/// Trims entries, filters invalid addresses, deduplicates case-insensitively, and caps at 10 recipients.
pub fn parse_recipient_list(raw: &str) -> Vec<String> {
    let mut seen = HashSet::new();
    let mut result = Vec::new();

    for entry in raw.split([',', ';']) {
        let trimmed = entry.trim();
        if trimmed.is_empty() || !is_valid_email(trimmed) {
            continue;
        }
        let lower = trimmed.to_ascii_lowercase();
        if seen.insert(lower) {
            result.push(trimmed.to_string());
            if result.len() >= MAX_RECIPIENTS {
                break;
            }
        }
    }

    result
}

/// Strips CR, LF, and control characters from an email header value to prevent header injection.
pub fn sanitize_header_value(val: &str) -> String {
    val.chars()
        .filter(|&c| !c.is_control())
        .collect::<String>()
        .trim()
        .to_string()
}

/// Escapes HTML special characters for safe interpolation inside email HTML templates.
pub fn escape_html(input: &str) -> String {
    let mut escaped = String::with_capacity(input.len());
    for ch in input.chars() {
        match ch {
            '&' => escaped.push_str("&amp;"),
            '<' => escaped.push_str("&lt;"),
            '>' => escaped.push_str("&gt;"),
            '"' => escaped.push_str("&quot;"),
            '\'' => escaped.push_str("&#39;"),
            _ => escaped.push(ch),
        }
    }
    escaped
}

/// Formats an RFC 5322 `From` header from a verified email address and optional display name.
pub fn format_from_header(from_address: &str, from_name: &str) -> String {
    let clean_addr = sanitize_header_value(from_address);
    let clean_name = sanitize_header_value(from_name);

    if clean_name.is_empty() {
        return clean_addr;
    }

    let needs_quoting = clean_name
        .chars()
        .any(|c| matches!(c, '"' | '\\' | ',' | ';' | '<' | '>' | '(' | ')' | ':' | '@' | '.'));

    if needs_quoting {
        let escaped_name = clean_name.replace('\\', "\\\\").replace('"', "\\\"");
        format!("\"{}\" <{}>", escaped_name, clean_addr)
    } else {
        format!("{} <{}>", clean_name, clean_addr)
    }
}

fn is_valid_cf_account_id(account_id: &str) -> bool {
    !account_id.is_empty()
        && account_id.len() <= 64
        && account_id
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_')
}

fn non_empty_trimmed(val: Option<&str>) -> Option<String> {
    val.map(|s| s.trim().to_string()).filter(|s| !s.is_empty())
}

/// Pure config status resolver enabling native `cargo test` coverage without wasm runtime bindings.
pub fn resolve_email_status_from_inputs(
    settings: &HashMap<String, String>,
    has_binding: bool,
    env_account_id: Option<&str>,
    env_api_key: Option<&str>,
) -> EmailConfigStatus {
    let enabled = settings
        .get(SETTING_EMAIL_ENABLED)
        .map(|v| v.trim().eq_ignore_ascii_case("true"))
        .unwrap_or(false);

    let from_address = settings
        .get(SETTING_EMAIL_FROM_ADDRESS)
        .map(|v| v.trim().to_string())
        .unwrap_or_default();

    let from_name = settings
        .get(SETTING_EMAIL_FROM_NAME)
        .and_then(|v| non_empty_trimmed(Some(v.as_str())))
        .or_else(|| {
            settings
                .get("site_title")
                .and_then(|v| non_empty_trimmed(Some(v.as_str())))
        })
        .unwrap_or_else(|| "Zygo CMS".to_string());

    let notify_submissions = settings
        .get(SETTING_EMAIL_NOTIFY_SUBMISSIONS)
        .map(|v| v.trim().eq_ignore_ascii_case("true"))
        .unwrap_or(false);

    let notify_to = settings
        .get(SETTING_EMAIL_NOTIFY_TO)
        .map(|v| v.trim().to_string())
        .unwrap_or_default();

    let settings_account_id = settings
        .get(SETTING_EMAIL_CF_ACCOUNT_ID)
        .and_then(|v| non_empty_trimmed(Some(v.as_str())));
    let env_account_id_clean = non_empty_trimmed(env_account_id);

    let (has_account_id, account_id_source) = if settings_account_id.is_some() {
        (true, "settings".to_string())
    } else if env_account_id_clean.is_some() {
        (true, "env".to_string())
    } else {
        (false, "none".to_string())
    };

    let settings_api_key = settings
        .get(SETTING_EMAIL_API_KEY)
        .and_then(|v| non_empty_trimmed(Some(v.as_str())))
        .filter(|v| !is_masked_placeholder(v));
    let env_api_key_clean = non_empty_trimmed(env_api_key);

    let (has_api_key, api_key_source) = if settings_api_key.is_some() {
        (true, "settings".to_string())
    } else if env_api_key_clean.is_some() {
        (true, "secret".to_string())
    } else {
        (false, "none".to_string())
    };

    let has_valid_from = is_valid_email(&from_address);

    let (transport, configured) = if has_binding {
        (EmailTransportKind::Binding.as_str().to_string(), has_valid_from)
    } else if has_account_id && has_api_key {
        (EmailTransportKind::RestApi.as_str().to_string(), has_valid_from)
    } else {
        (EmailTransportKind::None.as_str().to_string(), false)
    };

    EmailConfigStatus {
        enabled,
        configured,
        transport,
        has_binding,
        has_api_key,
        api_key_source,
        has_account_id,
        account_id_source,
        from_address,
        from_name,
        notify_submissions,
        notify_to,
    }
}

fn read_env_account_id(env: &Env) -> Option<String> {
    env.var("CF_ACCOUNT_ID")
        .or_else(|_| env.secret("CF_ACCOUNT_ID"))
        .ok()
        .map(|v| v.to_string())
        .and_then(|s| non_empty_trimmed(Some(s.as_str())))
}

fn read_env_api_key(env: &Env) -> Option<String> {
    env.secret("EMAIL_API_KEY")
        .or_else(|_| env.var("EMAIL_API_KEY"))
        .ok()
        .map(|v| v.to_string())
        .and_then(|s| non_empty_trimmed(Some(s.as_str())))
}

/// Resolves the live email sender configuration status from Worker bindings/env and D1 settings.
pub fn resolve_email_status(env: &Env, settings: &HashMap<String, String>) -> EmailConfigStatus {
    let has_binding = env.send_email("EMAIL").is_ok();
    let env_account_id = read_env_account_id(env);
    let env_api_key = read_env_api_key(env);

    resolve_email_status_from_inputs(
        settings,
        has_binding,
        env_account_id.as_deref(),
        env_api_key.as_deref(),
    )
}

/// Builds a branded HTML + plain-text user invitation email.
pub fn build_invite_email(params: &InviteEmailParams) -> OutboundEmail {
    let site_title = non_empty_trimmed(Some(params.site_title.as_str()))
        .map(|s| sanitize_header_value(&s))
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| "Zygo CMS".to_string());

    let recipient_email = params.recipient_email.trim().to_string();
    let greeting_name = params
        .display_name
        .as_deref()
        .and_then(|s| non_empty_trimmed(Some(s)))
        .unwrap_or_else(|| "there".to_string());

    let role = non_empty_trimmed(Some(params.role.as_str())).unwrap_or_else(|| "author".to_string());
    let admin_url = params.admin_url.trim().to_string();
    let invited_by = params
        .invited_by
        .as_deref()
        .and_then(|s| non_empty_trimmed(Some(s)));

    let subject = sanitize_header_value(&format!("You've been invited to {}", site_title));

    let invited_by_text = match &invited_by {
        Some(inviter) => format!(" by {}", inviter),
        None => String::new(),
    };

    let text = format!(
        "Hi {greeting_name},\n\n\
         You have been invited{invited_by_text} to join {site_title} with the \"{role}\" role.\n\n\
         Access the admin dashboard here:\n\
         {admin_url}\n\n\
         Please sign in using your email: {recipient_email}\n\n\
         Welcome aboard!\n\
         — {site_title}"
    );

    let esc_site = escape_html(&site_title);
    let esc_name = escape_html(&greeting_name);
    let esc_role = escape_html(&role);
    let esc_url = escape_html(&admin_url);
    let esc_email = escape_html(&recipient_email);
    let esc_invited_by = match &invited_by {
        Some(inviter) => format!(" by <strong>{}</strong>", escape_html(inviter)),
        None => String::new(),
    };

    let html = format!(
        r##"<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:24px;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:10px;padding:32px;">
    <h1 style="margin:0 0 16px;font-size:20px;line-height:1.3;color:#0f172a;">You've been invited to {esc_site}</h1>
    <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">Hi {esc_name},</p>
    <p style="margin:0 0 20px;font-size:15px;line-height:1.6;">You have been invited{esc_invited_by} to join the team on <strong>{esc_site}</strong> with the <strong>{esc_role}</strong> role.</p>
    <p style="margin:0 0 24px;">
      <a href="{esc_url}" style="display:inline-block;background-color:#0891b2;color:#ffffff;text-decoration:none;font-weight:600;font-size:15px;padding:12px 22px;border-radius:6px;">Open Admin Dashboard</a>
    </p>
    <p style="margin:0 0 12px;font-size:13px;line-height:1.5;color:#475569;">Sign in using your email address: <strong>{esc_email}</strong></p>
    <p style="margin:0;font-size:12px;line-height:1.5;color:#64748b;word-break:break-all;">Direct link: <a href="{esc_url}" style="color:#0891b2;">{esc_url}</a></p>
  </div>
</body>
</html>"##
    );

    OutboundEmail {
        to: if recipient_email.is_empty() {
            Vec::new()
        } else {
            vec![recipient_email]
        },
        subject,
        text,
        html,
        reply_to: None,
    }
}

/// Builds a contact form submission alert email with `Reply-To` set to the visitor's email.
pub fn build_submission_notification_email(params: &SubmissionEmailParams) -> OutboundEmail {
    let site_title = non_empty_trimmed(Some(params.site_title.as_str()))
        .map(|s| sanitize_header_value(&s))
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| "Zygo CMS".to_string());

    let form_name = non_empty_trimmed(Some(params.form_name.as_str()))
        .map(|s| sanitize_header_value(&s))
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| "contact".to_string());

    let sender_email = params.sender_email.trim().to_string();
    let sender_name = params
        .sender_name
        .as_deref()
        .and_then(|s| non_empty_trimmed(Some(s)));
    let custom_subject = params
        .subject
        .as_deref()
        .and_then(|s| non_empty_trimmed(Some(s)));
    let message = params
        .message
        .as_deref()
        .and_then(|s| non_empty_trimmed(Some(s)));
    let page_path = params
        .page_path
        .as_deref()
        .and_then(|s| non_empty_trimmed(Some(s)));
    let submissions_url = params
        .submissions_url
        .as_deref()
        .and_then(|s| non_empty_trimmed(Some(s)));

    let sender_label = sender_name
        .as_deref()
        .unwrap_or_else(|| if sender_email.is_empty() { "a visitor" } else { sender_email.as_str() });

    let subject = match &custom_subject {
        Some(subj) => sanitize_header_value(&format!(
            "[{}] New {} submission: {}",
            site_title, form_name, subj
        )),
        None => sanitize_header_value(&format!(
            "[{}] New {} submission from {}",
            site_title, form_name, sender_label
        )),
    };

    let reply_to = if is_valid_email(&sender_email) {
        Some(sender_email.clone())
    } else {
        None
    };

    let metadata_pairs: Vec<(String, String)> = params
        .metadata_json
        .as_deref()
        .and_then(|raw| serde_json::from_str::<serde_json::Value>(raw).ok())
        .and_then(|val| val.as_object().cloned())
        .map(|obj| {
            let mut pairs: Vec<(String, String)> = obj
                .into_iter()
                .map(|(k, v)| {
                    let rendered = match v {
                        serde_json::Value::String(s) => s,
                        other => other.to_string(),
                    };
                    (k, rendered)
                })
                .collect();
            pairs.sort_by(|a, b| a.0.cmp(&b.0));
            pairs
        })
        .unwrap_or_default();

    let mut text = format!("New {form_name} form submission on {site_title}\n\n");
    if let Some(ref name) = sender_name {
        text.push_str(&format!("Name: {name}\n"));
    }
    text.push_str(&format!("Email: {sender_email}\n"));
    if let Some(ref subj) = custom_subject {
        text.push_str(&format!("Subject: {subj}\n"));
    }
    if let Some(ref path) = page_path {
        text.push_str(&format!("Page: {path}\n"));
    }
    if !metadata_pairs.is_empty() {
        text.push_str("\nAdditional fields:\n");
        for (k, v) in &metadata_pairs {
            text.push_str(&format!("- {k}: {v}\n"));
        }
    }
    if let Some(ref msg) = message {
        text.push_str(&format!("\nMessage:\n{msg}\n"));
    }
    if let Some(ref url) = submissions_url {
        text.push_str(&format!("\nView submissions in Admin:\n{url}\n"));
    }

    let esc_site = escape_html(&site_title);
    let esc_form = escape_html(&form_name);
    let esc_email = escape_html(&sender_email);

    let mut rows_html = String::new();
    if let Some(ref name) = sender_name {
        rows_html.push_str(&format!(
            "<tr><td style=\"padding:6px 12px 6px 0;font-weight:600;color:#475569;vertical-align:top;\">Name</td><td style=\"padding:6px 0;color:#0f172a;\">{}</td></tr>",
            escape_html(name)
        ));
    }
    rows_html.push_str(&format!(
        "<tr><td style=\"padding:6px 12px 6px 0;font-weight:600;color:#475569;vertical-align:top;\">Email</td><td style=\"padding:6px 0;color:#0f172a;\"><a href=\"mailto:{esc_email}\" style=\"color:#0891b2;\">{esc_email}</a></td></tr>"
    ));
    if let Some(ref subj) = custom_subject {
        rows_html.push_str(&format!(
            "<tr><td style=\"padding:6px 12px 6px 0;font-weight:600;color:#475569;vertical-align:top;\">Subject</td><td style=\"padding:6px 0;color:#0f172a;\">{}</td></tr>",
            escape_html(subj)
        ));
    }
    if let Some(ref path) = page_path {
        rows_html.push_str(&format!(
            "<tr><td style=\"padding:6px 12px 6px 0;font-weight:600;color:#475569;vertical-align:top;\">Page</td><td style=\"padding:6px 0;color:#0f172a;\">{}</td></tr>",
            escape_html(path)
        ));
    }
    for (k, v) in &metadata_pairs {
        rows_html.push_str(&format!(
            "<tr><td style=\"padding:6px 12px 6px 0;font-weight:600;color:#475569;vertical-align:top;\">{}</td><td style=\"padding:6px 0;color:#0f172a;\">{}</td></tr>",
            escape_html(k),
            escape_html(v)
        ));
    }

    let message_html = match &message {
        Some(msg) => {
            let formatted = escape_html(msg).replace('\n', "<br>");
            format!(
                "<div style=\"margin-top:20px;padding:16px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;font-size:14px;line-height:1.6;color:#0f172a;\">{formatted}</div>"
            )
        }
        None => String::new(),
    };

    let admin_cta_html = match &submissions_url {
        Some(url) => {
            let esc_url = escape_html(url);
            format!(
                "<p style=\"margin:24px 0 0;\"><a href=\"{esc_url}\" style=\"display:inline-block;background-color:#0891b2;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;padding:10px 18px;border-radius:6px;\">View in Admin Submissions</a></p>"
            )
        }
        None => String::new(),
    };

    let html = format!(
        r##"<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:24px;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
  <div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:10px;padding:28px;">
    <h1 style="margin:0 0 16px;font-size:19px;line-height:1.3;color:#0f172a;">New {esc_form} submission on {esc_site}</h1>
    <table style="width:100%;border-collapse:collapse;font-size:14px;">{rows_html}</table>
    {message_html}
    {admin_cta_html}
    <p style="margin:20px 0 0;font-size:12px;color:#64748b;">Reply directly to this email to respond to {esc_email}.</p>
  </div>
</body>
</html>"##
    );

    OutboundEmail {
        to: params.recipients.clone(),
        subject,
        text,
        html,
        reply_to,
    }
}

/// Builds a verification test email confirming Cloudflare Email Service delivery.
pub fn build_test_email(site_title: &str, to: &str, transport: &str) -> OutboundEmail {
    let clean_site = non_empty_trimmed(Some(site_title))
        .map(|s| sanitize_header_value(&s))
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| "Zygo CMS".to_string());

    let transport_label = match transport {
        "binding" => "Cloudflare Workers Email Binding (send_email)",
        "rest_api" => "Cloudflare Email Sending REST API",
        other if !other.is_empty() => other,
        _ => "Cloudflare Email Service",
    };

    let subject = sanitize_header_value(&format!(
        "[{}] Test Email — Email Sender Connected",
        clean_site
    ));

    let text = format!(
        "This is a test email from {clean_site}.\n\n\
         Your Cloudflare Email Service integration is working properly.\n\
         Active transport: {transport_label}\n"
    );

    let esc_site = escape_html(&clean_site);
    let esc_transport = escape_html(transport_label);

    let html = format!(
        r##"<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:24px;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:10px;padding:32px;">
    <h1 style="margin:0 0 12px;font-size:20px;color:#0f172a;">Email Sender Connected</h1>
    <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">This is a test email from <strong>{esc_site}</strong>. Your transactional email configuration is working.</p>
    <p style="margin:0;font-size:13px;color:#475569;">Active transport: <strong>{esc_transport}</strong></p>
  </div>
</body>
</html>"##
    );

    let clean_to = to.trim().to_string();

    OutboundEmail {
        to: if clean_to.is_empty() {
            Vec::new()
        } else {
            vec![clean_to]
        },
        subject,
        text,
        html,
        reply_to: None,
    }
}

/// Builds the JSON request body for the Cloudflare Email Sending REST API.
pub fn build_rest_api_payload(
    from_address: &str,
    from_name: &str,
    to: &[String],
    subject: &str,
    text: &str,
    html: &str,
    reply_to: Option<&str>,
) -> serde_json::Value {
    let to_value = if to.len() == 1 {
        serde_json::Value::String(to[0].clone())
    } else {
        serde_json::Value::Array(
            to.iter()
                .cloned()
                .map(serde_json::Value::String)
                .collect(),
        )
    };

    let mut payload = serde_json::json!({
        "from": format_from_header(from_address, from_name),
        "to": to_value,
        "subject": sanitize_header_value(subject),
        "text": text,
        "html": html,
    });

    if let Some(rt) = reply_to.map(str::trim).filter(|s| is_valid_email(s)) {
        payload["reply_to"] = serde_json::Value::String(rt.to_string());
    }

    payload
}

/// Parses a Cloudflare Email Sending REST API HTTP response into an optional message ID or error string.
pub fn parse_cloudflare_email_response(
    status_code: u16,
    body_text: &str,
) -> std::result::Result<Option<String>, String> {
    let parsed = serde_json::from_str::<serde_json::Value>(body_text).ok();

    let cf_errors = parsed
        .as_ref()
        .and_then(|v| v.get("errors"))
        .and_then(|e| e.as_array())
        .map(|arr| {
            arr.iter()
                .filter_map(|item| {
                    item.get("message")
                        .and_then(|m| m.as_str())
                        .map(|s| s.to_string())
                        .or_else(|| item.as_str().map(|s| s.to_string()))
                })
                .collect::<Vec<String>>()
        })
        .unwrap_or_default();

    let explicit_failure = parsed
        .as_ref()
        .and_then(|v| v.get("success"))
        .and_then(|s| s.as_bool())
        == Some(false);

    if (200..300).contains(&status_code) && !explicit_failure {
        let message_id = parsed
            .as_ref()
            .and_then(|v| v.get("result").or(Some(v)))
            .and_then(|res| {
                res.get("message_id")
                    .or_else(|| res.get("messageId"))
                    .or_else(|| res.get("id"))
            })
            .and_then(|id| id.as_str())
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty());
        return Ok(message_id);
    }

    if !cf_errors.is_empty() {
        return Err(format!(
            "Cloudflare Email API error ({}): {}",
            status_code,
            cf_errors.join("; ")
        ));
    }

    let snippet = body_text.trim();
    if snippet.is_empty() {
        Err(format!("Cloudflare Email API returned HTTP {}", status_code))
    } else {
        let truncated: String = snippet.chars().take(240).collect();
        Err(format!(
            "Cloudflare Email API returned HTTP {}: {}",
            status_code, truncated
        ))
    }
}

/// Dispatches an outbound email via Priority 1 (`EMAIL` Workers binding) or Priority 2 (Cloudflare REST API).
pub async fn send_outbound_email(
    env: &Env,
    settings: &HashMap<String, String>,
    email: &OutboundEmail,
) -> EmailDeliveryOutcome {
    let status = resolve_email_status(env, settings);

    if !is_valid_email(&status.from_address) {
        return EmailDeliveryOutcome {
            attempted: false,
            sent: false,
            transport: None,
            message_id: None,
            error: Some("A valid From Email Address must be configured.".to_string()),
        };
    }

    let clean_to: Vec<String> = email
        .to
        .iter()
        .map(|s| s.trim().to_string())
        .filter(|s| is_valid_email(s))
        .take(MAX_RECIPIENTS)
        .collect();

    if clean_to.is_empty() {
        return EmailDeliveryOutcome {
            attempted: false,
            sent: false,
            transport: None,
            message_id: None,
            error: Some("At least one valid recipient email address is required.".to_string()),
        };
    }

    let clean_subject = sanitize_header_value(&email.subject);
    let clean_from_name = sanitize_header_value(&status.from_name);
    let clean_reply_to = email
        .reply_to
        .as_deref()
        .map(str::trim)
        .filter(|s| is_valid_email(s));

    // Priority 1: Native Cloudflare Workers [[send_email]] binding ("EMAIL")
    if let Ok(binding) = env.send_email("EMAIL") {
        let builder = if !clean_from_name.is_empty() {
            let from_addr = EmailAddress::new(&clean_from_name, &status.from_address);
            if clean_to.len() == 1 {
                SendEmailBuilder::builder_with_email_address_and_str(
                    &from_addr,
                    &clean_to[0],
                    &clean_subject,
                )
            } else {
                SendEmailBuilder::builder_with_email_address_and_slice(
                    &from_addr,
                    &clean_to,
                    &clean_subject,
                )
            }
        } else if clean_to.len() == 1 {
            SendEmailBuilder::builder(&status.from_address, &clean_to[0], &clean_subject)
        } else {
            SendEmailBuilder::builder_with_str_and_slice(
                &status.from_address,
                &clean_to,
                &clean_subject,
            )
        };

        let builder = builder.text(&email.text).html(&email.html);
        let builder = if let Some(rt) = clean_reply_to {
            builder.reply_to(rt)
        } else {
            builder
        };

        let built = builder.build();
        return match binding.send_with_builder(&built).await {
            Ok(res) => {
                let msg_id = res.message_id();
                EmailDeliveryOutcome {
                    attempted: true,
                    sent: true,
                    transport: Some(EmailTransportKind::Binding.as_str().to_string()),
                    message_id: if msg_id.is_empty() { None } else { Some(msg_id) },
                    error: None,
                }
            }
            Err(err) => {
                let err_msg = err
                    .message()
                    .as_string()
                    .filter(|s| !s.is_empty())
                    .unwrap_or_else(|| format!("{:?}", err));
                EmailDeliveryOutcome {
                    attempted: true,
                    sent: false,
                    transport: Some(EmailTransportKind::Binding.as_str().to_string()),
                    message_id: None,
                    error: Some(format!("Cloudflare Email binding failed: {}", err_msg)),
                }
            }
        };
    }

    // Priority 2: Cloudflare Email Sending REST API
    let account_id = settings
        .get(SETTING_EMAIL_CF_ACCOUNT_ID)
        .and_then(|v| non_empty_trimmed(Some(v.as_str())))
        .or_else(|| read_env_account_id(env));

    let api_key = settings
        .get(SETTING_EMAIL_API_KEY)
        .and_then(|v| non_empty_trimmed(Some(v.as_str())))
        .filter(|v| !is_masked_placeholder(v))
        .or_else(|| read_env_api_key(env));

    let (Some(account_id), Some(api_key)) = (account_id, api_key) else {
        return EmailDeliveryOutcome {
            attempted: false,
            sent: false,
            transport: None,
            message_id: None,
            error: Some(
                "Email sender is not configured. Bind [[send_email]] (EMAIL) or configure Cloudflare Account ID and Email API Token."
                    .to_string(),
            ),
        };
    };

    if !is_valid_cf_account_id(&account_id) {
        return EmailDeliveryOutcome {
            attempted: false,
            sent: false,
            transport: Some(EmailTransportKind::RestApi.as_str().to_string()),
            message_id: None,
            error: Some("Invalid Cloudflare Account ID format.".to_string()),
        };
    }

    let endpoint = format!(
        "https://api.cloudflare.com/client/v4/accounts/{}/email/sending/send",
        account_id
    );

    let payload = build_rest_api_payload(
        &status.from_address,
        &clean_from_name,
        &clean_to,
        &clean_subject,
        &email.text,
        &email.html,
        clean_reply_to,
    );

    let headers = Headers::new();
    if let Err(e) = headers.set("Authorization", &format!("Bearer {}", api_key)) {
        return EmailDeliveryOutcome {
            attempted: true,
            sent: false,
            transport: Some(EmailTransportKind::RestApi.as_str().to_string()),
            message_id: None,
            error: Some(format!("Failed to set Authorization header: {}", e)),
        };
    }
    if let Err(e) = headers.set("Content-Type", "application/json") {
        return EmailDeliveryOutcome {
            attempted: true,
            sent: false,
            transport: Some(EmailTransportKind::RestApi.as_str().to_string()),
            message_id: None,
            error: Some(format!("Failed to set Content-Type header: {}", e)),
        };
    }

    let body_str = match serde_json::to_string(&payload) {
        Ok(s) => s,
        Err(e) => {
            return EmailDeliveryOutcome {
                attempted: true,
                sent: false,
                transport: Some(EmailTransportKind::RestApi.as_str().to_string()),
                message_id: None,
                error: Some(format!("Failed to serialize email payload: {}", e)),
            };
        }
    };

    let mut init = RequestInit::new();
    init.with_method(Method::Post);
    init.with_headers(headers);
    init.with_body(Some(worker::wasm_bindgen::JsValue::from_str(&body_str)));

    let cf_req = match Request::new_with_init(&endpoint, &init) {
        Ok(r) => r,
        Err(e) => {
            return EmailDeliveryOutcome {
                attempted: true,
                sent: false,
                transport: Some(EmailTransportKind::RestApi.as_str().to_string()),
                message_id: None,
                error: Some(format!("Failed to build Cloudflare Email request: {}", e)),
            };
        }
    };

    match Fetch::Request(cf_req).send().await {
        Ok(mut res) => {
            let status_code = res.status_code();
            let resp_text = res.text().await.unwrap_or_default();
            match parse_cloudflare_email_response(status_code, &resp_text) {
                Ok(message_id) => EmailDeliveryOutcome {
                    attempted: true,
                    sent: true,
                    transport: Some(EmailTransportKind::RestApi.as_str().to_string()),
                    message_id,
                    error: None,
                },
                Err(err_msg) => EmailDeliveryOutcome {
                    attempted: true,
                    sent: false,
                    transport: Some(EmailTransportKind::RestApi.as_str().to_string()),
                    message_id: None,
                    error: Some(err_msg),
                },
            }
        }
        Err(e) => EmailDeliveryOutcome {
            attempted: true,
            sent: false,
            transport: Some(EmailTransportKind::RestApi.as_str().to_string()),
            message_id: None,
            error: Some(format!("Failed to call Cloudflare Email API: {}", e)),
        },
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_is_valid_email() {
        assert!(is_valid_email("user@example.com"));
        assert!(is_valid_email("first.last+tag@sub.example.co.uk"));
        assert!(is_valid_email("noreply@my-domain.io"));

        assert!(!is_valid_email(""));
        assert!(!is_valid_email("plainaddress"));
        assert!(!is_valid_email("@example.com"));
        assert!(!is_valid_email("user@"));
        assert!(!is_valid_email("user@localhost"));
        assert!(!is_valid_email("user@.example.com"));
        assert!(!is_valid_email("user@example.com."));
        assert!(!is_valid_email("user@example..com"));
        assert!(!is_valid_email("user@-example.com"));
        assert!(!is_valid_email("user@example-.com"));
        assert!(!is_valid_email("user@example.c"));
        assert!(!is_valid_email(" user@example.com"));
        assert!(!is_valid_email("user@example.com "));
        assert!(!is_valid_email("user name@example.com"));
        assert!(!is_valid_email("user@example.com\r\nBcc: evil@example.com"));
        assert!(!is_valid_email("a@b@example.com"));
        assert!(!is_valid_email(&format!("{}@example.com", "a".repeat(65))));
    }

    #[test]
    fn test_parse_recipient_list() {
        let raw = "alice@example.com, bob@example.com; ALICE@example.com, invalid-addr, carol@sub.domain.org ; ";
        let parsed = parse_recipient_list(raw);
        assert_eq!(
            parsed,
            vec![
                "alice@example.com",
                "bob@example.com",
                "carol@sub.domain.org"
            ]
        );

        // Caps at 10 recipients
        let many: String = (0..15)
            .map(|i| format!("user{}@example.com", i))
            .collect::<Vec<_>>()
            .join(", ");
        let capped = parse_recipient_list(&many);
        assert_eq!(capped.len(), MAX_RECIPIENTS);
        assert_eq!(capped[0], "user0@example.com");
        assert_eq!(capped[9], "user9@example.com");
    }

    #[test]
    fn test_sanitize_header_value() {
        assert_eq!(sanitize_header_value("Hello World"), "Hello World");
        assert_eq!(
            sanitize_header_value("Subject\r\nBcc: attacker@evil.com"),
            "SubjectBcc: attacker@evil.com"
        );
        assert_eq!(sanitize_header_value("  clean\0value\t "), "cleanvalue");
    }

    #[test]
    fn test_escape_html() {
        assert_eq!(
            escape_html(r#"<script>alert("xss" & 'test')</script>"#),
            "&lt;script&gt;alert(&quot;xss&quot; &amp; &#39;test&#39;)&lt;/script&gt;"
        );
    }

    #[test]
    fn test_format_from_header() {
        assert_eq!(
            format_from_header("noreply@example.com", ""),
            "noreply@example.com"
        );
        assert_eq!(
            format_from_header("noreply@example.com", "Zygo CMS"),
            "Zygo CMS <noreply@example.com>"
        );
        assert_eq!(
            format_from_header("noreply@example.com", "Acme, Inc."),
            "\"Acme, Inc.\" <noreply@example.com>"
        );
        assert_eq!(
            format_from_header("noreply@example.com", "Line1\r\nLine2"),
            "Line1Line2 <noreply@example.com>"
        );
    }

    #[test]
    fn test_build_invite_email() {
        let email = build_invite_email(&InviteEmailParams {
            recipient_email: "jane@example.com".to_string(),
            display_name: Some("Jane <Admin>".to_string()),
            role: "editor".to_string(),
            site_title: "Acme & Co".to_string(),
            admin_url: "https://admin.acme.com/admin".to_string(),
            invited_by: Some("Boss".to_string()),
        });

        assert_eq!(email.to, vec!["jane@example.com"]);
        assert_eq!(email.subject, "You've been invited to Acme & Co");
        assert_eq!(email.reply_to, None);
        assert!(email.text.contains("Hi Jane <Admin>"));
        assert!(email.text.contains("https://admin.acme.com/admin"));
        assert!(email.text.contains("editor"));
        assert!(email.html.contains("Jane &lt;Admin&gt;"));
        assert!(email.html.contains("Acme &amp; Co"));
        assert!(email.html.contains("href=\"https://admin.acme.com/admin\""));
    }

    #[test]
    fn test_build_submission_notification_email() {
        let email = build_submission_notification_email(&SubmissionEmailParams {
            recipients: vec!["owner@example.com".to_string()],
            site_title: "My Blog".to_string(),
            form_name: "contact".to_string(),
            page_path: Some("/contact".to_string()),
            sender_name: Some("Visitor <script>".to_string()),
            sender_email: "visitor@example.com".to_string(),
            subject: Some("Partnership\r\nInjected".to_string()),
            message: Some("Hello!\n<b>World</b>".to_string()),
            metadata_json: Some(r#"{"phone":"555-0100"}"#.to_string()),
            submissions_url: Some("https://admin.example.com/submissions".to_string()),
        });

        assert_eq!(email.to, vec!["owner@example.com"]);
        assert_eq!(email.reply_to.as_deref(), Some("visitor@example.com"));
        assert_eq!(
            email.subject,
            "[My Blog] New contact submission: PartnershipInjected"
        );
        assert!(email.text.contains("phone: 555-0100"));
        assert!(email.text.contains("https://admin.example.com/submissions"));
        assert!(email.html.contains("Visitor &lt;script&gt;"));
        assert!(email.html.contains("Hello!<br>&lt;b&gt;World&lt;/b&gt;"));
        assert!(!email.html.contains("<script>"));
    }

    #[test]
    fn test_build_test_email() {
        let email = build_test_email("Zygo Site", "admin@example.com", "binding");
        assert_eq!(email.to, vec!["admin@example.com"]);
        assert_eq!(email.subject, "[Zygo Site] Test Email — Email Sender Connected");
        assert!(email.text.contains("Cloudflare Workers Email Binding"));
        assert!(email.html.contains("Cloudflare Workers Email Binding"));
    }

    #[test]
    fn test_resolve_email_status_priority_and_sources() {
        // 1. Binding wins over REST API when both are present
        let mut settings = HashMap::new();
        settings.insert(SETTING_EMAIL_ENABLED.into(), "true".into());
        settings.insert(SETTING_EMAIL_FROM_ADDRESS.into(), "noreply@example.com".into());
        settings.insert(SETTING_EMAIL_FROM_NAME.into(), "Acme".into());
        settings.insert(SETTING_EMAIL_CF_ACCOUNT_ID.into(), "acct-settings".into());
        settings.insert(SETTING_EMAIL_API_KEY.into(), "key-settings".into());
        settings.insert(SETTING_EMAIL_NOTIFY_SUBMISSIONS.into(), "true".into());
        settings.insert(SETTING_EMAIL_NOTIFY_TO.into(), "alerts@example.com".into());

        let status = resolve_email_status_from_inputs(
            &settings,
            true,
            Some("acct-env"),
            Some("key-secret"),
        );
        assert!(status.enabled);
        assert!(status.configured);
        assert_eq!(status.transport, "binding");
        assert!(status.has_binding);
        assert!(status.has_api_key);
        assert_eq!(status.api_key_source, "settings");
        assert!(status.has_account_id);
        assert_eq!(status.account_id_source, "settings");
        assert_eq!(status.from_address, "noreply@example.com");
        assert_eq!(status.from_name, "Acme");
        assert!(status.notify_submissions);
        assert_eq!(status.notify_to, "alerts@example.com");

        // 2. REST API via Worker env/secret fallback when settings lack creds
        let mut minimal = HashMap::new();
        minimal.insert(SETTING_EMAIL_FROM_ADDRESS.into(), "noreply@example.com".into());
        minimal.insert("site_title".into(), "Site Title".into());

        let status_env = resolve_email_status_from_inputs(
            &minimal,
            false,
            Some("acct-env"),
            Some("key-secret"),
        );
        assert!(!status_env.enabled);
        assert!(status_env.configured);
        assert_eq!(status_env.transport, "rest_api");
        assert_eq!(status_env.account_id_source, "env");
        assert_eq!(status_env.api_key_source, "secret");
        assert_eq!(status_env.from_name, "Site Title");

        // 3. Missing from_address marks configured = false even with binding
        let empty = HashMap::new();
        let status_no_from = resolve_email_status_from_inputs(&empty, true, None, None);
        assert!(!status_no_from.configured);
        assert!(status_no_from.has_binding);
        assert_eq!(status_no_from.transport, "binding");
        assert_eq!(status_no_from.from_name, "Zygo CMS");

        // 4. Masked placeholder api key is not treated as configured
        let mut masked = HashMap::new();
        masked.insert(SETTING_EMAIL_FROM_ADDRESS.into(), "noreply@example.com".into());
        masked.insert(SETTING_EMAIL_CF_ACCOUNT_ID.into(), "acct-123".into());
        masked.insert(SETTING_EMAIL_API_KEY.into(), "••••••••".into());
        let status_masked = resolve_email_status_from_inputs(&masked, false, None, None);
        assert!(!status_masked.has_api_key);
        assert_eq!(status_masked.api_key_source, "none");
        assert!(!status_masked.configured);
        assert_eq!(status_masked.transport, "none");
    }

    #[test]
    fn test_build_rest_api_payload() {
        let single = build_rest_api_payload(
            "noreply@example.com",
            "Zygo CMS",
            &["a@example.com".to_string()],
            "Hello",
            "plain",
            "<p>html</p>",
            Some("reply@example.com"),
        );
        assert_eq!(single["from"], "Zygo CMS <noreply@example.com>");
        assert_eq!(single["to"], "a@example.com");
        assert_eq!(single["reply_to"], "reply@example.com");

        let multi = build_rest_api_payload(
            "noreply@example.com",
            "",
            &["a@example.com".to_string(), "b@example.com".to_string()],
            "Hello",
            "plain",
            "<p>html</p>",
            None,
        );
        assert_eq!(multi["from"], "noreply@example.com");
        assert_eq!(multi["to"], serde_json::json!(["a@example.com", "b@example.com"]));
        assert!(multi.get("reply_to").is_none());
    }

    #[test]
    fn test_parse_cloudflare_email_response() {
        let ok_res = parse_cloudflare_email_response(
            200,
            r#"{"success":true,"result":{"message_id":"msg_123"}}"#,
        );
        assert_eq!(ok_res.unwrap(), Some("msg_123".to_string()));

        let ok_camel = parse_cloudflare_email_response(
            202,
            r#"{"success":true,"result":{"messageId":"msg_456"}}"#,
        );
        assert_eq!(ok_camel.unwrap(), Some("msg_456".to_string()));

        let err_res = parse_cloudflare_email_response(
            403,
            r#"{"success":false,"errors":[{"code":10000,"message":"Authentication error"}]}"#,
        );
        let err_msg = err_res.unwrap_err();
        assert!(err_msg.contains("403"));
        assert!(err_msg.contains("Authentication error"));

        let err_text = parse_cloudflare_email_response(500, "Internal failure");
        assert!(err_text.unwrap_err().contains("500"));
    }
}
