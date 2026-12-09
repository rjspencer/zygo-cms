export interface SettingsProps {}

export interface SettingsFormValues {
  siteTitle: string;
  canonicalOrigin: string;
  description: string;
  analyticsEnabled: boolean;
  analyticsSiteTag: string;
  docsModeEnabled: boolean;
  docsPath: string;
  siteLogo: string;
  siteLogoDark: string;
  siteFavicon: string;
  defaultOgImage: string;
  footerText: string;
  aiBotsProtection: string;
  aiSearch: string;
  aiTraining: string;
  aiUser: string;
  emailEnabled: boolean;
  emailFromAddress: string;
  emailFromName: string;
  emailCfAccountId: string;
  emailApiKey: string;
  emailNotifySubmissions: boolean;
  emailNotifyTo: string;
}

export interface SettingsApiResponse {
  site_title?: string;
  canonical_origin?: string;
  description?: string;
  analytics_enabled?: string;
  analytics_site_tag?: string;
  docs_mode_enabled?: string;
  docs_path?: string;
  site_logo?: string;
  site_logo_dark?: string;
  site_favicon?: string;
  default_og_image?: string;
  footer_text?: string;
  email_enabled?: string;
  email_from_address?: string;
  email_from_name?: string;
  email_cf_account_id?: string;
  email_api_key?: string;
  email_notify_submissions?: string;
  email_notify_to?: string;
  [key: string]: unknown;
}

export interface AiCrawlApiResponse {
  configured: boolean;
  message?: string;
  error?: string;
  ai_bots_protection?: string;
  ai_search?: string;
  ai_training?: string;
  ai_user?: string;
}

export interface EmailStatusApiResponse {
  enabled: boolean;
  configured: boolean;
  transport: 'binding' | 'rest_api' | 'none';
  has_binding: boolean;
  has_api_key: boolean;
  api_key_source: 'settings' | 'secret' | 'none';
  has_account_id: boolean;
  account_id_source: 'settings' | 'env' | 'none';
  from_address: string;
  from_name: string;
  notify_submissions: boolean;
  notify_to: string;
}

export interface SendTestEmailResponse {
  success: boolean;
  to: string;
  transport: 'binding' | 'rest_api';
  message_id?: string;
}
