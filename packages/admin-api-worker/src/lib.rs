mod auth;
mod cache;
mod media;
mod sanitize;
mod utils;
mod handlers;

use worker::*;

pub fn extract_root_domain(host: &str) -> String {
    let is_ip = host.parse::<std::net::IpAddr>().is_ok();
    let parts: Vec<&str> = host.split('.').collect();
    if !is_ip && parts.len() > 2 {
        parts[1..].join(".")
    } else {
        host.to_string()
    }
}

pub fn is_valid_cors_origin(
    origin: &str,
    root_domain: &str,
    admin_sub: &str,
    public_sub: &str,
) -> bool {
    if origin.is_empty() {
        return false;
    }
    if origin.starts_with("http://localhost:") || origin.starts_with("http://127.0.0.1:") {
        return true;
    }
    if origin == format!("https://{}.{}", admin_sub, root_domain)
        || origin == format!("https://{}.{}", public_sub, root_domain)
        || origin == format!("https://{}", root_domain)
    {
        return true;
    }
    // Subdomain of root_domain (e.g. https://sub.root_domain)
    if let Some(host_part) = origin.strip_prefix("https://") {
        let host_no_port = host_part.split(':').next().unwrap_or(host_part);
        if host_no_port.ends_with(&format!(".{}", root_domain)) {
            return true;
        }
    }
    false
}

#[event(fetch)]
async fn fetch(req: Request, env: Env, _ctx: Context) -> Result<Response> {
    let req_url = req.url()?;
    let host = req_url.host_str().unwrap_or("");
    let admin_sub = env
        .var("ADMIN_SUBDOMAIN")
        .ok()
        .map(|v| v.to_string())
        .unwrap_or_else(|| "admin".to_string());
    let public_sub = env
        .var("PUBLIC_SUBDOMAIN")
        .ok()
        .map(|v| v.to_string())
        .unwrap_or_else(|| "www".to_string());

    let root_domain = extract_root_domain(host);

    let origin = req.headers().get("Origin")?.unwrap_or_default();
    let is_valid_origin = is_valid_cors_origin(&origin, &root_domain, &admin_sub, &public_sub);
        
    let allowed_origin = if is_valid_origin && !origin.is_empty() {
        origin
    } else {
        format!("https://{}.{}", admin_sub, root_domain)
    };
    
    let cors = Cors::new()
        .with_credentials(true)
        .with_origins(vec![allowed_origin])
        .with_allowed_headers(vec!["*"])
        .with_methods(vec![Method::Get, Method::Post, Method::Put, Method::Delete, Method::Options]);

    let router = Router::new()
        // Admin routes
        .get_async("/api/admin/dashboard", handlers::admin::dashboard)
        .get_async("/api/admin/pages", handlers::admin::pages)
        .get_async("/api/admin/posts", handlers::admin::posts)
        .get_async("/api/admin/docs", handlers::admin::docs)
        .get_async("/api/admin/editor", handlers::admin::editor)
        .get_async("/api/admin/editor/:id", handlers::admin::editor_id)
        .get_async("/api/admin/navigation", handlers::admin::navigation)
        .get_async("/api/admin/section-templates", handlers::admin::section_templates)
        .get_async("/api/admin/content-types", handlers::admin::content_types)
        .get_async("/api/admin/analytics", handlers::admin::analytics)
        .get_async("/api/admin/export", handlers::backup::export_backup)
        .post_async("/api/admin/import", handlers::backup::import_backup)
        .get_async("/api/settings", handlers::api::get_settings)
        .post_async("/api/settings", handlers::api::update_setting)
        .get_async("/api/cloudflare/ai-crawl", handlers::cloudflare::get_ai_crawl)
        .put_async("/api/cloudflare/ai-crawl", handlers::cloudflare::update_ai_crawl)
        .post_async("/api/cache/clear", handlers::cache_admin::clear_cache)
        .get_async("/api/analytics", handlers::api::get_analytics)
        .get_async("/api/me", handlers::api::get_me)
        .get_async("/api/auth/login", handlers::api::auth_login)
        
        // Admin API routes - Email
        .get_async("/api/admin/email/status", handlers::email::get_email_status)
        .post_async("/api/admin/email/test", handlers::email::send_test_email)

        // Admin API routes - Users
        .get_async("/api/admin/users", handlers::users::list_users)
        .post_async("/api/admin/users", handlers::users::create_user)
        .post_async("/api/admin/users/:id/resend-invite", handlers::users::resend_invite)
        .put_async("/api/admin/users/:id", handlers::users::update_user)
        .delete_async("/api/admin/users/:id", handlers::users::delete_user)
        
        // API routes - Menus
        .get_async("/api/menus", handlers::api::get_menus)
        .get_async("/api/menus/:name", handlers::api::get_menu)
        .put_async("/api/menus/:name", handlers::api::put_menu)
        
        // API routes - Section Templates
        .get_async("/api/section-templates", handlers::section_templates::list_section_templates)
        .post_async("/api/section-templates", handlers::section_templates::upsert_section_template)
        .get_async("/api/section-templates/:id", handlers::section_templates::get_section_template)
        .post_async("/api/section-templates/:id", handlers::section_templates::upsert_section_template)
        .put_async("/api/section-templates/:id", handlers::section_templates::upsert_section_template)
        .delete_async("/api/section-templates/:id", handlers::section_templates::delete_section_template)

        .get_async("/api/section-templates/:id/revisions", handlers::section_templates::list_section_template_revisions)
        .post_async("/api/section-templates/:id/restore/:revision_id", handlers::section_templates::restore_section_template_revision)

        // Backwards compatibility aliases for Content Types
        .get_async("/api/content-types", handlers::section_templates::list_section_templates)
        .post_async("/api/content-types", handlers::section_templates::upsert_section_template)
        .get_async("/api/content-types/:id", handlers::section_templates::get_section_template)
        .post_async("/api/content-types/:id", handlers::section_templates::upsert_section_template)
        .put_async("/api/content-types/:id", handlers::section_templates::upsert_section_template)
        .delete_async("/api/content-types/:id", handlers::section_templates::delete_section_template)
        
        .get_async("/api/content-types/:id/revisions", handlers::section_templates::list_section_template_revisions)
        .post_async("/api/content-types/:id/restore/:revision_id", handlers::section_templates::restore_section_template_revision)

        // API routes - Layout Templates (Docs Template, Posts Template, Page Template)
        .get_async("/api/layout-templates", handlers::layout_templates::list_layout_templates)
        .get_async("/api/layout-templates/:id", handlers::layout_templates::get_layout_template)
        .put_async("/api/layout-templates/:id", handlers::layout_templates::update_layout_template)
        .post_async("/api/layout-templates/:id", handlers::layout_templates::update_layout_template)
        .get_async("/api/layout-templates/:id/revisions", handlers::layout_templates::list_layout_template_revisions)
        .post_async("/api/layout-templates/:id/restore/:revision_id", handlers::layout_templates::restore_layout_template_revision)
        .post_async("/api/layout-templates/:id/reset", handlers::layout_templates::reset_layout_template)

        // API routes - Themes
        .get_async("/api/themes", handlers::themes::list_themes)
        .post_async("/api/themes", handlers::themes::create_theme)
        .put_async("/api/themes/activate", handlers::themes::activate_theme)
        .put_async("/api/themes/:id/rename", handlers::themes::rename_theme)
        .post_async("/api/themes/:id/duplicate", handlers::themes::duplicate_theme)
        .get_async("/api/themes/:id", handlers::themes::get_theme)
        .put_async("/api/themes/:id", handlers::themes::update_theme)
        .delete_async("/api/themes/:id", handlers::themes::delete_theme)

        // API routes - Media
        .post_async("/api/media", handlers::api::upload_media)
        .get_async("/api/media", handlers::api::list_media)
        .post_async("/api/media/sync", handlers::api::sync_media)
        .put_async("/api/media/:key", handlers::api::update_media)
        .patch_async("/api/media/:key", handlers::api::update_media)
        .delete_async("/api/media/:key", handlers::api::delete_media)
        .get_async("/media/:key", handlers::api::stream_media)
        .get_async("/api/media/:key", handlers::api::stream_media)
        
        // API routes - Trackable Links
        .get_async("/api/entries/:id/links", handlers::trackable_links::list_links)
        .post_async("/api/entries/:id/links", handlers::trackable_links::create_link)
        .delete_async("/api/links/:id", handlers::trackable_links::delete_link)

        // API routes - Redirects
        .get_async("/api/redirects", handlers::redirects::list_redirects)
        .post_async("/api/redirects", handlers::redirects::create_redirect)
        .put_async("/api/redirects/:id", handlers::redirects::update_redirect)
        .delete_async("/api/redirects/:id", handlers::redirects::delete_redirect)

        // API routes - Form Submissions
        .get_async("/api/submissions", handlers::submissions::list_submissions)
        .get_async("/api/submissions/stats", handlers::submissions::get_submission_stats)
        .get_async("/api/submissions/:id", handlers::submissions::get_submission)
        .put_async("/api/submissions/:id", handlers::submissions::update_submission_status)
        .delete_async("/api/submissions/:id", handlers::submissions::delete_submission)
        // API routes - Entries
        .get_async("/api/search", handlers::api::search_entries_api)
        .get_async("/api/entries", handlers::api::get_entries)
        .post_async("/api/entries/bulk", handlers::api::bulk_entries)
        .get_async("/api/posts", handlers::api::get_posts)
        .post_async("/api/entries", handlers::api::create_entry)
        .put_async("/api/entries/:id", handlers::api::update_entry)
        .delete_async("/api/entries/:id", handlers::api::delete_entry)
        .post_async("/api/entries/:id/restore", handlers::api::restore_entry)
        
        // API routes - Revisions
        .get_async("/api/entries/:id/revisions", handlers::api::get_revisions)
        .get_async("/api/revisions/:id", handlers::api::get_revision)

        // Preview routes
        .get_async("/preview/:token", handlers::api::preview)
        .get_async("/api/preview/:token", handlers::api::preview)
        
        // CORS preflight catch-all
        .options("/*catchall", |_, _| Response::empty());

    match router.run(req, env).await {
        Ok(res) => Ok(res.with_cors(&cors)?),
        Err(e) => Err(e),
    }
}

#[event(scheduled)]
async fn scheduled(event: ScheduledEvent, env: Env, _ctx: ScheduleContext) {
    worker::console_log!("Scheduled cron triggered: {}", event.cron());
    
    // Offset by 1 second as requested
    worker::Delay::from(std::time::Duration::from_secs(1)).await;
    
    // Handle Scheduled Publishing
    if let Ok(db) = env.d1("DB") {
        match zygo_core::db::entry::publish_scheduled_entries(&db).await {
            Ok(published) => {
                if !published.is_empty() {
                    worker::console_log!("Published {} scheduled entries.", published.len());
                    let mut urls_to_purge = vec!["/".to_string(), "/rss.xml".to_string(), "/sitemap.xml".to_string()];
                    for entry in published {
                        urls_to_purge.push(entry.path());
                    }
                    cache::purge_urls(&env, urls_to_purge).await;
                }
            }
            Err(e) => worker::console_error!("Failed to check scheduled entries: {e}"),
        }
    }

    // Handle Media Sync
    if event.cron() == "0 0 * * 0" {
        if let Err(e) = media::sync_r2_to_d1(&env).await {
            worker::console_error!("Scheduled R2-to-D1 sync error: {e}");
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_extract_root_domain() {
        assert_eq!(extract_root_domain("api.example.com"), "example.com");
        assert_eq!(extract_root_domain("admin-api.example.com"), "example.com");
        assert_eq!(extract_root_domain("custom.sub.example.com"), "sub.example.com");
        assert_eq!(extract_root_domain("example.com"), "example.com");
        assert_eq!(extract_root_domain("localhost"), "localhost");
        assert_eq!(extract_root_domain("127.0.0.1"), "127.0.0.1");
    }

    #[test]
    fn test_is_valid_cors_origin() {
        let root = "example.com";
        let admin = "admin";
        let public = "www";

        // Admin and public subdomains
        assert!(is_valid_cors_origin("https://admin.example.com", root, admin, public));
        assert!(is_valid_cors_origin("https://www.example.com", root, admin, public));
        assert!(is_valid_cors_origin("https://example.com", root, admin, public));

        // Custom admin subdomain
        assert!(is_valid_cors_origin("https://custom-admin.example.com", root, "custom-admin", public));

        // Arbitrary subdomain of root
        assert!(is_valid_cors_origin("https://blog.example.com", root, admin, public));

        // Localhost / 127.0.0.1
        assert!(is_valid_cors_origin("http://localhost:5173", root, admin, public));
        assert!(is_valid_cors_origin("http://127.0.0.1:8787", root, admin, public));

        // Invalid origins
        assert!(!is_valid_cors_origin("", root, admin, public));
        assert!(!is_valid_cors_origin("https://evil.com", root, admin, public));
        assert!(!is_valid_cors_origin("https://notexample.com", root, admin, public));
        assert!(!is_valid_cors_origin("https://evilexample.com", root, admin, public));
    }
}
