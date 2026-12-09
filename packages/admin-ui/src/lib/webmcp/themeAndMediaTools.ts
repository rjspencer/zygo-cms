import React from 'react';
import { apiFetch } from '../../utils/api';
import { useRegisterWebMCPTools } from '../../providers/WebMCPProvider';
import type { WebMCPToolDefinition, WebMCPToolResult } from './types';

export const DEFAULT_THEME_TOKENS: Record<string, any> = {
  fontUrl:
    'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Newsreader:ital,opsz,wght@0,6..72,400..700;1,6..72,400..700&display=swap',
  fontHeadline: "'Newsreader', Georgia, serif",
  fontBody: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
  colorBg: '#faf8f5',
  colorText: '#1c1917',
  colorTextMuted: '#78716c',
  colorAccent: '#991b1b',
  colorSurface: '#ffffff',
  colorBorder: '#e7e5e4',
  maxWidth: '1920px',
  fontSizeBase: '18px',
  lineHeightBody: '1.75',
  headerLayout: 'centered',
  headerBorderStyle: 'double',
  headerTitleSize: '2rem',
  headerNavTransform: 'uppercase',
  headerPadding: '1.75rem 2rem 1.25rem 2rem',
  headerTagline: '',
  borderRadius: '8px',
  boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)',
};

export const DEFAULT_THEME_SETTINGS: Record<string, string> = {
  theme_font_url: DEFAULT_THEME_TOKENS.fontUrl,
  theme_font_headline: DEFAULT_THEME_TOKENS.fontHeadline,
  theme_font_body: DEFAULT_THEME_TOKENS.fontBody,
  theme_color_bg: DEFAULT_THEME_TOKENS.colorBg,
  theme_color_text: DEFAULT_THEME_TOKENS.colorText,
  theme_color_text_muted: DEFAULT_THEME_TOKENS.colorTextMuted,
  theme_color_accent: DEFAULT_THEME_TOKENS.colorAccent,
  theme_color_surface: DEFAULT_THEME_TOKENS.colorSurface,
  theme_color_border: DEFAULT_THEME_TOKENS.colorBorder,
  theme_max_width: DEFAULT_THEME_TOKENS.maxWidth,
  theme_font_size_base: DEFAULT_THEME_TOKENS.fontSizeBase,
  theme_line_height: DEFAULT_THEME_TOKENS.lineHeightBody,
  theme_header_layout: DEFAULT_THEME_TOKENS.headerLayout,
  theme_header_border_style: DEFAULT_THEME_TOKENS.headerBorderStyle,
  theme_header_title_size: DEFAULT_THEME_TOKENS.headerTitleSize,
  theme_header_nav_transform: DEFAULT_THEME_TOKENS.headerNavTransform,
  theme_header_padding: DEFAULT_THEME_TOKENS.headerPadding,
  theme_header_tagline: DEFAULT_THEME_TOKENS.headerTagline,
  theme_border_radius: DEFAULT_THEME_TOKENS.borderRadius,
  theme_box_shadow: DEFAULT_THEME_TOKENS.boxShadow,
};

export interface ThemeEditorWebMCPOptions<T = any> {
  tokens: T;
  setTokens: React.Dispatch<React.SetStateAction<T>> | ((tokens: T | ((prev: T) => T)) => void);
  onReset?: () => void;
  onSave?: () => Promise<any> | void;
  onSaveAsCustom?: (e?: any, name?: string) => Promise<any> | void;
  onSelectPreset?: (themeName: string) => void;
  onApplyFontPreset?: (preset: any) => void;
  selectedThemeName?: string;
  activeThemeName?: string;
}

/**
 * Registers active live-preview theme tools when ThemeEditor is mounted.
 * Allows an AI agent to inspect and update in-memory theme tokens in real time,
 * switch presets, and persist them via editor mechanisms.
 */
export function useThemeEditorWebMCP<T extends Record<string, any> = Record<string, any>>(
  options: ThemeEditorWebMCPOptions<T>
): void {
  const optionsRef = React.useRef(options);
  optionsRef.current = options;

  const tools = React.useMemo<WebMCPToolDefinition[]>(() => {
    return [
      {
        name: 'theme_get_active_tokens',
        description: 'Get active in-memory theme tokens and styling state currently loaded in ThemeEditor',
        inputSchema: {
          type: 'object',
          properties: {},
        },
        handler: (): WebMCPToolResult => {
          const currentTokens = optionsRef.current.tokens;
          return {
            toolResult: currentTokens,
            content: [{ type: 'text', text: JSON.stringify(currentTokens, null, 2) }],
          };
        },
      },
      {
        name: 'theme_update_live_tokens',
        description: 'Update live in-memory theme tokens in ThemeEditor to preview styling changes in real-time without saving to backend',
        inputSchema: {
          type: 'object',
          properties: {
            tokens: {
              type: 'object',
              description: 'Partial or complete theme tokens to apply in-memory (e.g. colorAccent, fontHeadline, headerLayout)',
            },
          },
          required: ['tokens'],
        },
        handler: (args: Record<string, any>): WebMCPToolResult => {
          const newTokens = (args.tokens && typeof args.tokens === 'object') ? args.tokens : {};
          optionsRef.current.setTokens((prev: any) => ({
            ...prev,
            ...newTokens,
          }));
          return {
            toolResult: { appliedTokens: newTokens },
            content: [{ type: 'text', text: `Live theme tokens updated: ${Object.keys(newTokens).join(', ')}` }],
          };
        },
      },
      {
        name: 'theme_reset_live_tokens',
        description: 'Reset live in-memory theme tokens in ThemeEditor to default values (Modern Editorial preset)',
        inputSchema: {
          type: 'object',
          properties: {},
        },
        handler: (): WebMCPToolResult => {
          if (optionsRef.current.onReset) {
            optionsRef.current.onReset();
          } else {
            optionsRef.current.setTokens((prev: any) => ({
              ...prev,
              ...DEFAULT_THEME_TOKENS,
            }));
          }
          return {
            toolResult: { reset: true },
            content: [{ type: 'text', text: 'Live theme tokens reset to Modern Editorial defaults.' }],
          };
        },
      },
      {
        name: 'theme_save_active',
        description: 'Persist active live theme tokens to settings and clear the unsaved changes state in ThemeEditor',
        inputSchema: {
          type: 'object',
          properties: {},
        },
        handler: async (): Promise<WebMCPToolResult> => {
          const opt = optionsRef.current;
          if (!opt.onSave) {
            return {
              isError: true,
              content: [{ type: 'text', text: 'Theme save handler is not available in the active editor.' }],
            };
          }
          try {
            await opt.onSave();
            return {
              toolResult: { success: true, theme: opt.selectedThemeName || opt.activeThemeName },
              content: [{ type: 'text', text: 'Active theme settings saved successfully.' }],
            };
          } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : String(err);
            return {
              isError: true,
              content: [{ type: 'text', text: `Failed to save theme settings: ${msg}` }],
            };
          }
        },
      },
      {
        name: 'theme_save_as_custom',
        description: 'Save the current in-memory tokens as a named custom theme in ThemeEditor',
        inputSchema: {
          type: 'object',
          properties: {
            name: {
              type: 'string',
              description: 'The name for the new custom theme',
            },
          },
          required: ['name'],
        },
        handler: async (args: Record<string, any>): Promise<WebMCPToolResult> => {
          const opt = optionsRef.current;
          if (!opt.onSaveAsCustom) {
            return {
              isError: true,
              content: [{ type: 'text', text: 'Save as custom theme handler is not available in the active editor.' }],
            };
          }
          const name = String(args.name || '').trim();
          if (!name) {
            return {
              isError: true,
              content: [{ type: 'text', text: 'A non-empty custom theme name is required.' }],
            };
          }
          try {
            await opt.onSaveAsCustom(undefined, name);
            return {
              toolResult: { success: true, themeName: name },
              content: [{ type: 'text', text: `Current tokens successfully saved as custom theme "${name}".` }],
            };
          } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : String(err);
            return {
              isError: true,
              content: [{ type: 'text', text: `Failed to save custom theme: ${msg}` }],
            };
          }
        },
      },
      {
        name: 'theme_select_preset',
        description: 'Switch the selected theme preset or apply a typography preset in ThemeEditor',
        inputSchema: {
          type: 'object',
          properties: {
            theme_name: {
              type: 'string',
              description: 'Name of built-in or custom theme preset to select (e.g., "Modern Editorial", "Warm Contemporary", "Bento-Brutalism", "Bento-Brutalism (Dark)")',
            },
            font_preset: {
              type: 'string',
              description: 'Name or partial name of font preset to apply (e.g., "Newsreader & Inter", "Space Grotesk & IBM Plex Mono", "Playfair Display & Source Sans")',
            },
          },
        },
        handler: (args: Record<string, any>): WebMCPToolResult => {
          const opt = optionsRef.current;
          const applied: Record<string, string> = {};

          if (args.theme_name) {
            if (!opt.onSelectPreset) {
              return {
                isError: true,
                content: [{ type: 'text', text: 'Select theme preset handler is not available in the active editor.' }],
              };
            }
            opt.onSelectPreset(String(args.theme_name));
            applied.theme_name = String(args.theme_name);
          }

          if (args.font_preset) {
            if (!opt.onApplyFontPreset) {
              return {
                isError: true,
                content: [{ type: 'text', text: 'Apply font preset handler is not available in the active editor.' }],
              };
            }
            opt.onApplyFontPreset(String(args.font_preset));
            applied.font_preset = String(args.font_preset);
          }

          return {
            toolResult: { success: true, applied },
            content: [{ type: 'text', text: `Theme preset selection updated: ${Object.keys(applied).join(', ') || 'none'}` }],
          };
        },
      },
    ];
  }, []);

  useRegisterWebMCPTools(tools);
}

/**
 * Creates global WebMCP tools for Theme Settings, Menus, and Media Management.
 */
export function createGlobalThemeMediaMenuTools(): WebMCPToolDefinition[] {
  return [
    {
      name: 'get_settings',
      description: 'Get all site settings including branding (site_title, site_logo, site_logo_dark, site_favicon, default_og_image, footer_text), canonical_origin, docs, analytics (analytics_enabled, analytics_site_tag), and Cloudflare Email Service settings (email_enabled, email_from_address, email_from_name, email_cf_account_id, email_api_key, email_notify_submissions, email_notify_to)',
      inputSchema: {
        type: 'object',
        properties: {},
      },
      handler: async (): Promise<WebMCPToolResult> => {
        const res = await apiFetch('/api/settings');
        if (!res.ok) {
          return {
            isError: true,
            content: [{ type: 'text', text: `Failed to fetch settings: ${res.statusText || res.status}` }],
          };
        }
        const data = await res.json();
        return {
          toolResult: data,
          content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
        };
      },
    },
    {
      name: 'update_settings',
      description: 'Update site settings in the backend (e.g. site_title, site_logo, site_logo_dark, site_favicon, default_og_image, footer_text, canonical_origin, docs_path, analytics_enabled, analytics_site_tag, email_enabled, email_from_address, email_from_name, email_cf_account_id, email_api_key, email_notify_submissions, email_notify_to)',
      inputSchema: {
        type: 'object',
        properties: {
          settings: {
            type: 'object',
            description: 'Key-value map of settings to update (e.g. site_title, analytics_enabled, email_enabled, email_from_address)',
            properties: {
              site_title: { type: 'string', description: 'Site title' },
              site_logo: { type: 'string', description: 'Public URL to site logo' },
              site_logo_dark: { type: 'string', description: 'Public URL to dark mode site logo' },
              site_favicon: { type: 'string', description: 'Public URL to site favicon' },
              default_og_image: { type: 'string', description: 'Public URL to default Open Graph image' },
              footer_text: { type: 'string', description: 'Footer markdown or plain text' },
              canonical_origin: { type: 'string', description: 'Primary public domain / origin' },
              docs_path: { type: 'string', description: 'Documentation root URL path' },
              analytics_enabled: { type: 'string', description: 'Enable or disable analytics tracking ("true" or "false")' },
              analytics_site_tag: { type: 'string', description: 'Cloudflare Web Analytics site tag/token for client-side beacon tracking' },
              email_enabled: { type: 'string', description: 'Enable or disable automatic transactional emails ("true" or "false")' },
              email_from_address: { type: 'string', description: 'Verified sender email address on a Cloudflare Email Sending onboarded domain' },
              email_from_name: { type: 'string', description: 'Optional sender display name (defaults to site title)' },
              email_cf_account_id: { type: 'string', description: 'Cloudflare Account ID for Email Sending REST API transport' },
              email_api_key: { type: 'string', description: 'Cloudflare API Token with Account Email Sending: Edit permission' },
              email_notify_submissions: { type: 'string', description: 'Enable or disable contact form submission email alerts ("true" or "false")' },
              email_notify_to: { type: 'string', description: 'Comma-separated recipient email address(es) for contact form alerts' },
            },
          },
        },
        required: ['settings'],
      },
      handler: async (args: Record<string, any>): Promise<WebMCPToolResult> => {
        const settings = (args.settings && typeof args.settings === 'object') ? args.settings : {};
        const res = await apiFetch('/api/settings', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ settings }),
        });
        if (!res.ok) {
          return {
            isError: true,
            content: [{ type: 'text', text: `Failed to update settings: ${res.statusText || res.status}` }],
          };
        }
        let resData: any = {};
        try {
          resData = await res.json();
        } catch {
          resData = { success: true };
        }
        return {
          toolResult: resData,
          content: [{ type: 'text', text: JSON.stringify(resData, null, 2) }],
        };
      },
    },
    {
      name: 'get_ai_crawl_settings',
      description: 'Get Cloudflare AI Crawl Control edge settings (ai_bots_protection, ai_search, ai_training, ai_user)',
      inputSchema: {
        type: 'object',
        properties: {},
      },
      handler: async (): Promise<WebMCPToolResult> => {
        const res = await apiFetch('/api/cloudflare/ai-crawl');
        if (!res.ok) {
          return {
            isError: true,
            content: [{ type: 'text', text: `Failed to fetch AI crawl settings: ${res.statusText || res.status}` }],
          };
        }
        const data = await res.json();
        return {
          toolResult: data,
          content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
        };
      },
    },
    {
      name: 'update_ai_crawl_settings',
      description: 'Update Cloudflare AI Crawl Control edge settings (ai_bots_protection, ai_search, ai_training, ai_user)',
      inputSchema: {
        type: 'object',
        properties: {
          ai_bots_protection: { type: 'string', enum: ['block', 'disabled'] },
          ai_search: { type: 'string', enum: ['block', 'disabled'] },
          ai_training: { type: 'string', enum: ['block', 'disallow', 'disabled'] },
          ai_user: { type: 'string', enum: ['block', 'disabled'] },
        },
      },
      handler: async (args: Record<string, any>): Promise<WebMCPToolResult> => {
        const res = await apiFetch('/api/cloudflare/ai-crawl', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(args),
        });
        if (!res.ok) {
          return {
            isError: true,
            content: [{ type: 'text', text: `Failed to update AI crawl settings: ${res.statusText || res.status}` }],
          };
        }
        let resData: any = {};
        try {
          resData = await res.json();
        } catch {
          resData = { success: true };
        }
        return {
          toolResult: resData,
          content: [{ type: 'text', text: JSON.stringify(resData, null, 2) }],
        };
      },
    },
    {
      name: 'clear_cache',
      description:
        'Purge all cached public pages at the Cloudflare edge and rotate the stylesheet hash so browsers reload CSS. Admin only. Use after style-only deploys or when the public site looks stale.',
      inputSchema: {
        type: 'object',
        properties: {},
      },
      handler: async (): Promise<WebMCPToolResult> => {
        const res = await apiFetch('/api/cache/clear', { method: 'POST' });
        if (!res.ok) {
          return {
            isError: true,
            content: [{ type: 'text', text: `Failed to clear cache: ${res.statusText || res.status}` }],
          };
        }
        let resData: any = {};
        try {
          resData = await res.json();
        } catch {
          resData = { success: true };
        }
        return {
          toolResult: resData,
          content: [{ type: 'text', text: JSON.stringify(resData, null, 2) }],
        };
      },
    },
    {
      name: 'get_theme_settings',
      description: 'Get current site theme settings and styling design tokens from the backend',
      inputSchema: {
        type: 'object',
        properties: {},
      },
      handler: async (): Promise<WebMCPToolResult> => {
        const res = await apiFetch('/api/settings');
        if (!res.ok) {
          return {
            isError: true,
            content: [{ type: 'text', text: `Failed to fetch theme settings: ${res.statusText || res.status}` }],
          };
        }
        const data = await res.json();
        return {
          toolResult: data,
          content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
        };
      },
    },
    {
      name: 'update_theme_settings',
      description: 'Update theme settings and design tokens in the backend (supports dry_run preview)',
      inputSchema: {
        type: 'object',
        properties: {
          settings: {
            type: 'object',
            description: 'Key-value map of theme settings or tokens to update',
          },
          dry_run: {
            type: 'boolean',
            description: 'If true, returns preview of theme token changes without persisting',
          },
        },
        required: ['settings'],
      },
      handler: async (args: Record<string, any>): Promise<WebMCPToolResult> => {
        const settings = (args.settings && typeof args.settings === 'object') ? args.settings : {};
        if (args.dry_run) {
          return {
            toolResult: { dry_run: true, settings },
            content: [{
              type: 'text',
              text: `[Dry Run] Preview of theme settings update:\n${JSON.stringify(settings, null, 2)}`,
            }],
          };
        }

        let res = await apiFetch('/api/settings', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(settings),
        });

        if (res.status === 404 || res.status === 405) {
          res = await apiFetch('/api/settings', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ settings }),
          });
        }

        if (!res.ok) {
          return {
            isError: true,
            content: [{ type: 'text', text: `Failed to update theme settings: ${res.statusText || res.status}` }],
          };
        }

        let resData: any = {};
        try {
          resData = await res.json();
        } catch {
          resData = { success: true };
        }

        return {
          toolResult: { settings, ...resData },
          content: [{ type: 'text', text: 'Theme settings successfully updated.' }],
        };
      },
    },
    {
      name: 'reset_theme_to_defaults',
      description: 'Reset theme settings to default values (supports dry_run preview)',
      inputSchema: {
        type: 'object',
        properties: {
          dry_run: {
            type: 'boolean',
            description: 'If true, returns preview of theme reset without persisting',
          },
        },
      },
      handler: async (args: Record<string, any>): Promise<WebMCPToolResult> => {
        if (args.dry_run) {
          return {
            toolResult: { dry_run: true, settings: DEFAULT_THEME_SETTINGS },
            content: [{
              type: 'text',
              text: `[Dry Run] Preview of theme settings reset to defaults:\n${JSON.stringify(DEFAULT_THEME_SETTINGS, null, 2)}`,
            }],
          };
        }

        let res = await apiFetch('/api/settings', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(DEFAULT_THEME_SETTINGS),
        });

        if (res.status === 404 || res.status === 405) {
          res = await apiFetch('/api/settings', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ settings: DEFAULT_THEME_SETTINGS }),
          });
        }

        if (!res.ok) {
          return {
            isError: true,
            content: [{ type: 'text', text: `Failed to reset theme settings: ${res.statusText || res.status}` }],
          };
        }

        let resData: any = {};
        try {
          resData = await res.json();
        } catch {
          resData = { success: true };
        }

        return {
          toolResult: { reset: true, settings: DEFAULT_THEME_SETTINGS, ...resData },
          content: [{ type: 'text', text: 'Theme settings successfully reset to defaults.' }],
        };
      },
    },
    {
      name: 'theme_list',
      description: 'List all themes in the CMS, including built-in presets and custom themes, with active primary and dark role indicators',
      inputSchema: {
        type: 'object',
        properties: {},
      },
      handler: async (): Promise<WebMCPToolResult> => {
        const [themesRes, settingsRes] = await Promise.all([
          apiFetch('/api/themes'),
          apiFetch('/api/settings'),
        ]);

        if (!themesRes.ok) {
          return {
            isError: true,
            content: [{ type: 'text', text: `Failed to fetch themes: ${themesRes.statusText || themesRes.status}` }],
          };
        }

        const themes = await themesRes.json();
        let settings: Record<string, string> = {};
        if (settingsRes.ok) {
          try {
            settings = await settingsRes.json();
          } catch {
            settings = {};
          }
        }

        const themePrimaryId =
          settings.theme_primary_id ||
          (Array.isArray(themes) ? themes.find((t: any) => t.name === settings.theme_active_name)?.id : undefined) ||
          (Array.isArray(themes) && themes.length > 0 ? themes[0].id : 'modern-editorial');
        const themeDarkId = settings.theme_dark_id?.trim() || null;

        const data = {
          themes,
          themePrimaryId,
          themeDarkId,
        };

        return {
          toolResult: data,
          content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
        };
      },
    },
    {
      name: 'theme_get',
      description: 'Get details and tokens for a specific theme by ID',
      inputSchema: {
        type: 'object',
        properties: {
          id: {
            type: 'string',
            description: 'The theme ID',
          },
        },
        required: ['id'],
      },
      handler: async (args: Record<string, any>): Promise<WebMCPToolResult> => {
        const id = String(args.id || '').trim();
        if (!id) {
          return {
            isError: true,
            content: [{ type: 'text', text: 'Theme ID is required.' }],
          };
        }

        const res = await apiFetch(`/api/themes/${encodeURIComponent(id)}`);
        if (!res.ok) {
          let errText = res.statusText || String(res.status);
          try {
            const errJson = await res.json();
            if (errJson?.message) errText = errJson.message;
          } catch {}
          return {
            isError: true,
            content: [{ type: 'text', text: `Failed to get theme: ${errText}` }],
          };
        }

        const data = await res.json();
        return {
          toolResult: data,
          content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
        };
      },
    },
    {
      name: 'theme_create',
      description: 'Create a new custom theme',
      inputSchema: {
        type: 'object',
        properties: {
          name: {
            type: 'string',
            description: 'Name of the new theme',
          },
          description: {
            type: 'string',
            description: 'Optional description of the theme',
          },
          baseThemeId: {
            type: 'string',
            description: 'Base theme preset or existing theme ID to copy tokens from',
          },
          tokens: {
            type: 'object',
            description: 'Custom theme design tokens object',
          },
        },
        required: ['name'],
      },
      handler: async (args: Record<string, any>): Promise<WebMCPToolResult> => {
        const name = String(args.name || '').trim();
        if (!name) {
          return {
            isError: true,
            content: [{ type: 'text', text: 'Theme name is required.' }],
          };
        }

        const payload: Record<string, any> = { name };
        if (args.description !== undefined) payload.description = args.description;
        if (args.baseThemeId !== undefined) {
          payload.baseThemeId = args.baseThemeId;
          payload.base_theme_id = args.baseThemeId;
        }
        if (args.tokens !== undefined) payload.tokens = args.tokens;

        const res = await apiFetch('/api/themes', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });

        if (!res.ok) {
          let errText = res.statusText || String(res.status);
          try {
            const errJson = await res.json();
            if (errJson?.message) errText = errJson.message;
          } catch {}
          return {
            isError: true,
            content: [{ type: 'text', text: `Failed to create theme: ${errText}` }],
          };
        }

        const data = await res.json();
        return {
          toolResult: data,
          content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
        };
      },
    },
    {
      name: 'theme_activate',
      description: 'Set a theme as the active Primary Theme or Dark Mode Variant, or clear the dark variant',
      inputSchema: {
        type: 'object',
        properties: {
          id: {
            type: ['string', 'null'],
            description: 'Theme ID, or null/empty to clear dark variant',
          },
          role: {
            type: 'string',
            enum: ['primary', 'dark'],
            description: 'Role to activate ("primary" or "dark")',
          },
        },
        required: ['role'],
      },
      handler: async (args: Record<string, any>): Promise<WebMCPToolResult> => {
        const role = String(args.role || '').toLowerCase();
        if (role !== 'primary' && role !== 'dark') {
          return {
            isError: true,
            content: [{ type: 'text', text: 'Role must be either "primary" or "dark".' }],
          };
        }

        const res = await apiFetch('/api/themes/activate', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: args.id ?? null,
            role,
          }),
        });

        if (!res.ok) {
          let errText = res.statusText || String(res.status);
          try {
            const errJson = await res.json();
            if (errJson?.message) errText = errJson.message;
          } catch {}
          return {
            isError: true,
            content: [{ type: 'text', text: `Failed to activate theme: ${errText}` }],
          };
        }

        const data = await res.json();
        return {
          toolResult: data,
          content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
        };
      },
    },
    {
      name: 'theme_duplicate',
      description: 'Duplicate an existing theme (built-in or custom) to create an editable copy',
      inputSchema: {
        type: 'object',
        properties: {
          id: {
            type: 'string',
            description: 'ID of theme to duplicate',
          },
        },
        required: ['id'],
      },
      handler: async (args: Record<string, any>): Promise<WebMCPToolResult> => {
        const id = String(args.id || '').trim();
        if (!id) {
          return {
            isError: true,
            content: [{ type: 'text', text: 'Theme ID is required.' }],
          };
        }

        const res = await apiFetch(`/api/themes/${encodeURIComponent(id)}/duplicate`, {
          method: 'POST',
        });

        if (!res.ok) {
          let errText = res.statusText || String(res.status);
          try {
            const errJson = await res.json();
            if (errJson?.message) errText = errJson.message;
          } catch {}
          return {
            isError: true,
            content: [{ type: 'text', text: `Failed to duplicate theme: ${errText}` }],
          };
        }

        const data = await res.json();
        return {
          toolResult: data,
          content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
        };
      },
    },
    {
      name: 'theme_rename',
      description: 'Rename a custom theme (built-in locked themes cannot be renamed)',
      inputSchema: {
        type: 'object',
        properties: {
          id: {
            type: 'string',
            description: 'Theme ID to rename',
          },
          name: {
            type: 'string',
            description: 'New theme name',
          },
        },
        required: ['id', 'name'],
      },
      handler: async (args: Record<string, any>): Promise<WebMCPToolResult> => {
        const id = String(args.id || '').trim();
        const name = String(args.name || '').trim();
        if (!id || !name) {
          return {
            isError: true,
            content: [{ type: 'text', text: 'Theme ID and new name are required.' }],
          };
        }

        const res = await apiFetch(`/api/themes/${encodeURIComponent(id)}/rename`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name }),
        });

        if (!res.ok) {
          let errText = res.statusText || String(res.status);
          try {
            const errJson = await res.json();
            if (errJson?.message) errText = errJson.message;
          } catch {}
          return {
            isError: true,
            content: [{ type: 'text', text: `Failed to rename theme: ${errText}` }],
          };
        }

        const data = await res.json();
        return {
          toolResult: data,
          content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
        };
      },
    },
    {
      name: 'theme_delete',
      description: 'Delete a custom theme (built-in locked themes and active themes cannot be deleted)',
      inputSchema: {
        type: 'object',
        properties: {
          id: {
            type: 'string',
            description: 'Theme ID to delete',
          },
        },
        required: ['id'],
      },
      handler: async (args: Record<string, any>): Promise<WebMCPToolResult> => {
        const id = String(args.id || '').trim();
        if (!id) {
          return {
            isError: true,
            content: [{ type: 'text', text: 'Theme ID is required.' }],
          };
        }

        const res = await apiFetch(`/api/themes/${encodeURIComponent(id)}`, {
          method: 'DELETE',
        });

        if (!res.ok) {
          let errText = res.statusText || String(res.status);
          try {
            const errJson = await res.json();
            if (errJson?.message) errText = errJson.message;
          } catch {}
          return {
            isError: true,
            content: [{ type: 'text', text: `Failed to delete theme: ${errText}` }],
          };
        }

        let data: any = { success: true };
        try {
          data = await res.json();
        } catch {}

        return {
          toolResult: data,
          content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
        };
      },
    },
    {
      name: 'get_menu',
      description: 'Get navigation menu items (optionally filtered by slug, e.g. "header" or "footer")',
      inputSchema: {
        type: 'object',
        properties: {
          slug: {
            type: 'string',
            description: 'Menu slug or name (e.g. "header" or "footer"). If omitted, returns all menus.',
          },
        },
      },
      handler: async (args: Record<string, any>): Promise<WebMCPToolResult> => {
        const slug = args.slug ? String(args.slug) : undefined;
        const res = await apiFetch('/api/menus');
        if (!res.ok) {
          return {
            isError: true,
            content: [{ type: 'text', text: `Failed to fetch menus: ${res.statusText || res.status}` }],
          };
        }

        const data = await res.json();
        let result: any = data;

        if (slug) {
          if (data && typeof data === 'object' && !Array.isArray(data) && data[slug]) {
            result = data[slug];
          } else if (Array.isArray(data)) {
            const found = data.find((m: any) => m.name === slug || m.slug === slug);
            if (found) {
              result = found;
            } else {
              return {
                isError: true,
                content: [{ type: 'text', text: `Menu not found for slug: ${slug}` }],
              };
            }
          } else {
            // Try fetching specific menu endpoint /api/menus/:name
            const singleRes = await apiFetch(`/api/menus/${encodeURIComponent(slug)}`);
            if (singleRes.ok) {
              result = await singleRes.json();
            } else {
              return {
                isError: true,
                content: [{ type: 'text', text: `Menu not found for slug: ${slug}` }],
              };
            }
          }
        }

        return {
          toolResult: result,
          content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
        };
      },
    },
    {
      name: 'update_menu_items',
      description: 'Update navigation menu items for a menu slug (supports dry_run preview)',
      inputSchema: {
        type: 'object',
        properties: {
          slug: {
            type: 'string',
            description: 'The menu slug/name to update (e.g. "header" or "footer", defaults to "header")',
          },
          items: {
            type: 'array',
            items: { type: 'object' },
            description: 'Array of menu items (title, url, target, children)',
          },
          dry_run: {
            type: 'boolean',
            description: 'If true, returns preview of menu changes without persisting',
          },
        },
        required: ['items'],
      },
      handler: async (args: Record<string, any>): Promise<WebMCPToolResult> => {
        const slug = String(args.slug || 'header');
        const items = Array.isArray(args.items) ? args.items : [];

        if (args.dry_run) {
          return {
            toolResult: { dry_run: true, slug, items },
            content: [{
              type: 'text',
              text: `[Dry Run] Preview of menu items update for "${slug}":\n${JSON.stringify(items, null, 2)}`,
            }],
          };
        }

        const res = await apiFetch(`/api/menus/${encodeURIComponent(slug)}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ items_json: JSON.stringify(items) }),
        });

        if (!res.ok) {
          return {
            isError: true,
            content: [{ type: 'text', text: `Failed to update menu items: ${res.statusText || res.status}` }],
          };
        }

        let resData: any = {};
        try {
          resData = await res.json();
        } catch {
          resData = { success: true };
        }

        if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
          window.dispatchEvent(new CustomEvent('zygo:menus-updated', { detail: { slug, items } }));
        }

        return {
          toolResult: { slug, items, ...resData },
          content: [{ type: 'text', text: `Navigation menu "${slug}" successfully updated with ${items.length} items.` }],
        };
      },
    },
    {
      name: 'list_media',
      description: 'List uploaded media files with optional search filtering and pagination',
      inputSchema: {
        type: 'object',
        properties: {
          page: {
            type: 'number',
            description: 'Page number for pagination (defaults to 1)',
          },
          limit: {
            type: 'number',
            description: 'Number of items per page (defaults to 24)',
          },
          query: {
            type: 'string',
            description: 'Search query matching filename, title, or alt text',
          },
        },
      },
        handler: async (args: Record<string, any>): Promise<WebMCPToolResult> => {
        const params = new URLSearchParams();
        if (args.query) params.set('search', String(args.query));
        if (args.page) params.set('page', String(args.page));
        if (args.limit) params.set('per_page', String(args.limit));
        const qs = params.toString();
        const url = qs ? `/api/media?${qs}` : '/api/media';

        const res = await apiFetch(url);
        if (!res.ok) {
          return {
            isError: true,
            content: [{ type: 'text', text: `Failed to fetch media: ${res.statusText || res.status}` }],
          };
        }

        const data = await res.json();
        let items: any[] = [];
        if (Array.isArray(data)) {
          items = data;
        } else if (Array.isArray(data.media)) {
          items = data.media;
        } else if (Array.isArray(data.items)) {
          items = data.items;
        }

        // Search query filtering
        if (args.query) {
          const q = String(args.query).toLowerCase();
          items = items.filter((item) => {
            const filename = String(item.filename || item.name || item.key || '').toLowerCase();
            const altText = String(item.alt_text || item.alt || '').toLowerCase();
            const title = String(item.title || '').toLowerCase();
            return filename.includes(q) || altText.includes(q) || title.includes(q);
          });
        }

        const page = Math.max(1, Number(args.page) || 1);
        const limit = Math.max(1, Number(args.limit) || 24);
        const total = (data.pagination && typeof data.pagination.total_items === 'number')
          ? data.pagination.total_items
          : items.length;

        let paginated = items;
        // Paginate in memory if backend did not paginate
        if (!data.pagination && items.length > limit) {
          const start = (page - 1) * limit;
          paginated = items.slice(start, start + limit);
        }

        const mediaWithAlt = paginated.map((item) => ({
          ...item,
          alt_text: item.alt_text !== undefined ? item.alt_text : (item.alt ?? ''),
        }));

        return {
          toolResult: {
            media: mediaWithAlt,
            page,
            limit,
            total,
          },
          content: [{
            type: 'text',
            text: JSON.stringify({
              media: mediaWithAlt,
              page,
              limit,
              total,
            }, null, 2),
          }],
        };
      },
    },
    {
      name: 'get_media_details',
      description: 'Get details for a specific media item by ID or key',
      inputSchema: {
        type: 'object',
        properties: {
          id: {
            type: 'string',
            description: 'The unique ID or key of the media item',
          },
        },
        required: ['id'],
      },
      handler: async (args: Record<string, any>): Promise<WebMCPToolResult> => {
        const id = String(args.id || '');
        if (!id) {
          return {
            isError: true,
            content: [{ type: 'text', text: 'Missing required media id' }],
          };
        }

        // Try /api/media/:id
        try {
          const res = await apiFetch(`/api/media/${encodeURIComponent(id)}`);
          if (res.ok) {
            const contentType = res.headers.get('content-type') || '';
            if (contentType.includes('application/json')) {
              const data = await res.json();
              return {
                toolResult: data,
                content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
              };
            }
          }
        } catch {
          // fallback to list
        }

        // Fallback: fetch media list and locate item
        const listRes = await apiFetch('/api/media');
        if (listRes.ok) {
          const data = await listRes.json();
          const items: any[] = Array.isArray(data)
            ? data
            : (Array.isArray(data.media) ? data.media : (Array.isArray(data.items) ? data.items : []));
          const found = items.find(
            (item) => String(item.id) === id || String(item.key) === id || String(item.filename) === id
          );
          if (found) {
            return {
              toolResult: found,
              content: [{ type: 'text', text: JSON.stringify(found, null, 2) }],
            };
          }
        }

        return {
          isError: true,
          content: [{ type: 'text', text: `Media item not found: ${id}` }],
        };
      },
    },
    {
      name: 'update_media_metadata',
      description: 'Update accessibility alt text and title for a media item',
      inputSchema: {
        type: 'object',
        properties: {
          id: {
            type: 'string',
            description: 'The unique ID or key of the media item',
          },
          alt_text: {
            type: 'string',
            description: 'Alternative text describing the media for accessibility',
          },
          title: {
            type: 'string',
            description: 'Optional title or caption for the media item',
          },
        },
        required: ['id', 'alt_text'],
      },
      handler: async (args: Record<string, any>): Promise<WebMCPToolResult> => {
        const id = String(args.id || args.key || '').trim();
        const alt_text = args.alt_text !== undefined && args.alt_text !== null ? String(args.alt_text) : '';
        const title = args.title !== undefined ? String(args.title) : undefined;

        if (!id) {
          return {
            isError: true,
            content: [{ type: 'text', text: 'Missing required media id' }],
          };
        }

        if (args.alt_text === undefined || args.alt_text === null) {
          return {
            isError: true,
            content: [{ type: 'text', text: 'Missing required alt_text' }],
          };
        }

        const res = await apiFetch(`/api/media/${encodeURIComponent(id)}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ alt_text, title }),
        });

        if (!res.ok) {
          return {
            isError: true,
            content: [{ type: 'text', text: `Failed to update media metadata: ${res.statusText || res.status}` }],
          };
        }

        let resData: any = {};
        try {
          resData = await res.json();
        } catch {
          resData = { success: true };
        }

        return {
          toolResult: { id, alt_text, title, ...resData },
          content: [{ type: 'text', text: `Media metadata updated for ${id}` }],
        };
      },
    },
  ];
}
