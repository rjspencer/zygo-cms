import { apiFetch } from '../../utils/api';
import type { WebMCPToolDefinition, WebMCPToolResult } from './types';

function errorResult(message: string): WebMCPToolResult {
  return {
    isError: true,
    content: [{ type: 'text', text: message }],
  };
}

function jsonResult(data: unknown): WebMCPToolResult {
  return {
    toolResult: data,
    content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
  };
}

async function extractErrorText(res: Response): Promise<string> {
  try {
    const text = await res.text();
    if (!text) {
      return res.statusText || String(res.status);
    }
    try {
      const parsed = JSON.parse(text);
      if (parsed && typeof parsed === 'object') {
        if (typeof parsed.error === 'string' && parsed.error.trim()) {
          return parsed.error;
        }
        if (typeof parsed.message === 'string' && parsed.message.trim()) {
          return parsed.message;
        }
      }
    } catch {
      // Fall back to raw response text
    }
    return text;
  } catch {
    return res.statusText || String(res.status);
  }
}

/**
 * Creates WebMCP tools for Cloudflare Email Service management in Zygo CMS:
 * - get_email_status
 * - send_test_email
 */
export function createGlobalEmailTools(): WebMCPToolDefinition[] {
  const getEmailStatusTool: WebMCPToolDefinition = {
    name: 'get_email_status',
    description:
      'Get Cloudflare Email Service configuration status, active transport (binding, rest_api, or none), sender identity, and contact form alert settings',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
    handler: async (): Promise<WebMCPToolResult> => {
      try {
        const res = await apiFetch('/api/admin/email/status');
        if (!res.ok) {
          const errText = await extractErrorText(res);
          return errorResult(`Failed to fetch email status: ${errText}`);
        }
        const data = await res.json();
        return jsonResult(data);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        return errorResult(`Failed to fetch email status: ${msg}`);
      }
    },
  };

  const sendTestEmailTool: WebMCPToolDefinition = {
    name: 'send_test_email',
    description:
      'Send a test email via the configured Cloudflare Email Service transport to verify delivery',
    inputSchema: {
      type: 'object',
      properties: {
        to: {
          type: 'string',
          description:
            'Optional recipient email address (defaults to the authenticated admin user email)',
        },
      },
      additionalProperties: false,
    },
    handler: async (args: Record<string, any>): Promise<WebMCPToolResult> => {
      if (args.to !== undefined && args.to !== null) {
        if (typeof args.to !== 'string' || !args.to.trim()) {
          return errorResult('Field "to" must be a non-empty email string.');
        }
      }

      const payload: Record<string, string> = {};
      if (typeof args.to === 'string') {
        payload.to = args.to.trim();
      }

      try {
        const res = await apiFetch('/api/admin/email/test', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (!res.ok) {
          const errText = await extractErrorText(res);
          return errorResult(`Failed to send test email: ${errText}`);
        }
        const data = await res.json();
        return jsonResult(data);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        return errorResult(`Failed to send test email: ${msg}`);
      }
    },
  };

  return [getEmailStatusTool, sendTestEmailTool];
}
