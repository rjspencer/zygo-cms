import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { tools, handleCallTool } from '../index.mjs';

describe('Zygo MCP CLI Bridge - Email Service & Invite Tools', () => {
  let mockFetch;

  beforeEach(() => {
    mockFetch = vi.fn();
    vi.stubGlobal('fetch', mockFetch);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('Tool Definitions & Strict Schemas', () => {
    it('registers email status, test email, and resend invite tools with strict schemas', () => {
      const names = tools.map((t) => t.name);
      expect(names).toEqual(
        expect.arrayContaining([
          'zygo_get_email_status',
          'zygo_send_test_email',
          'zygo_resend_user_invite'
        ])
      );

      const getStatus = tools.find((t) => t.name === 'zygo_get_email_status');
      expect(getStatus.inputSchema.type).toBe('object');
      expect(getStatus.inputSchema.properties).toEqual({});
      expect(getStatus.inputSchema.additionalProperties).toBe(false);

      const sendTest = tools.find((t) => t.name === 'zygo_send_test_email');
      expect(sendTest.inputSchema.type).toBe('object');
      expect(sendTest.inputSchema.properties).toHaveProperty('to');
      expect(sendTest.inputSchema.properties.to.type).toBe('string');
      expect(sendTest.inputSchema.additionalProperties).toBe(false);

      const resendInvite = tools.find((t) => t.name === 'zygo_resend_user_invite');
      expect(resendInvite.inputSchema.type).toBe('object');
      expect(resendInvite.inputSchema.properties).toHaveProperty('id');
      expect(resendInvite.inputSchema.properties.id.type).toBe('number');
      expect(resendInvite.inputSchema.required).toEqual(['id']);
      expect(resendInvite.inputSchema.additionalProperties).toBe(false);
    });

    it('declares optional send_invite boolean on zygo_create_user schema', () => {
      const createUser = tools.find((t) => t.name === 'zygo_create_user');
      expect(createUser.inputSchema.additionalProperties).toBe(false);
      expect(createUser.inputSchema.properties).toHaveProperty('send_invite');
      expect(createUser.inputSchema.properties.send_invite.type).toBe('boolean');
      expect(createUser.inputSchema.required).toEqual(['email']);
    });

    it('declares all 7 Cloudflare Email Service keys on zygo_update_settings schema', () => {
      const updateSettings = tools.find((t) => t.name === 'zygo_update_settings');
      const settingsProps = updateSettings.inputSchema.properties.settings.properties;

      const emailKeys = [
        'email_enabled',
        'email_from_address',
        'email_from_name',
        'email_cf_account_id',
        'email_api_key',
        'email_notify_submissions',
        'email_notify_to'
      ];

      for (const key of emailKeys) {
        expect(settingsProps).toHaveProperty(key);
        expect(settingsProps[key].type).toBe('string');
      }
    });
  });

  describe('zygo_get_email_status', () => {
    it('fetches email configuration status via GET /api/admin/email/status', async () => {
      const mockStatus = {
        enabled: true,
        configured: true,
        transport: 'binding',
        has_binding: true,
        has_api_key: false,
        api_key_source: 'none',
        has_account_id: false,
        account_id_source: 'none',
        from_address: 'noreply@example.com',
        from_name: 'Zygo Site',
        notify_submissions: true,
        notify_to: 'team@example.com'
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockStatus
      });

      const res = await handleCallTool({
        params: { name: 'zygo_get_email_status', arguments: {} }
      });

      expect(res.isError).toBeUndefined();
      expect(res.toolResult).toEqual(mockStatus);
      expect(JSON.parse(res.content[0].text)).toEqual(mockStatus);
      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringMatching(/\/api\/admin\/email\/status$/),
        expect.objectContaining({ headers: expect.any(Object) })
      );
    });

    it('returns isError: true when GET /api/admin/email/status fails', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 403,
        text: async () => 'Forbidden: admin role required'
      });

      const res = await handleCallTool({
        params: { name: 'zygo_get_email_status', arguments: {} }
      });

      expect(res.isError).toBe(true);
      expect(res.content[0].text).toContain('403');
    });
  });

  describe('zygo_send_test_email', () => {
    it('sends test email to explicit recipient via POST /api/admin/email/test', async () => {
      const mockResp = {
        success: true,
        to: 'admin@example.com',
        transport: 'rest_api',
        message_id: 'msg_123'
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockResp
      });

      const res = await handleCallTool({
        params: { name: 'zygo_send_test_email', arguments: { to: '  admin@example.com  ' } }
      });

      expect(res.isError).toBeUndefined();
      expect(res.toolResult).toEqual(mockResp);
      const [url, init] = mockFetch.mock.calls[0];
      expect(url).toMatch(/\/api\/admin\/email\/test$/);
      expect(init.method).toBe('POST');
      expect(JSON.parse(init.body)).toEqual({ to: 'admin@example.com' });
    });

    it('sends empty JSON object when "to" is omitted', async () => {
      const mockResp = {
        success: true,
        to: 'self@example.com',
        transport: 'binding'
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockResp
      });

      const res = await handleCallTool({
        params: { name: 'zygo_send_test_email', arguments: {} }
      });

      expect(res.isError).toBeUndefined();
      expect(res.toolResult).toEqual(mockResp);
      const [url, init] = mockFetch.mock.calls[0];
      expect(url).toMatch(/\/api\/admin\/email\/test$/);
      expect(init.method).toBe('POST');
      expect(JSON.parse(init.body)).toEqual({});
    });

    it('rejects blank or non-string "to" without calling API', async () => {
      for (const badTo of ['', '   ', 123, null]) {
        const res = await handleCallTool({
          params: { name: 'zygo_send_test_email', arguments: { to: badTo } }
        });
        expect(res.isError).toBe(true);
      }
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('handles API error responses (e.g. 429 rate limit or 502 delivery failure)', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 502,
        text: async () => 'Cloudflare Email Service error'
      });

      const res = await handleCallTool({
        params: { name: 'zygo_send_test_email', arguments: { to: 'admin@example.com' } }
      });

      expect(res.isError).toBe(true);
      expect(res.content[0].text).toContain('502');
    });
  });

  describe('zygo_resend_user_invite', () => {
    it('resends user invite via POST /api/admin/users/:id/resend-invite', async () => {
      const mockResp = {
        success: true,
        user_id: 7,
        email: 'writer@example.com',
        invite_email: {
          attempted: true,
          sent: true,
          transport: 'binding'
        }
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockResp
      });

      const res = await handleCallTool({
        params: { name: 'zygo_resend_user_invite', arguments: { id: 7 } }
      });

      expect(res.isError).toBeUndefined();
      expect(res.toolResult).toEqual(mockResp);
      const [url, init] = mockFetch.mock.calls[0];
      expect(url).toMatch(/\/api\/admin\/users\/7\/resend-invite$/);
      expect(init.method).toBe('POST');
    });

    it('rejects invalid user IDs without calling API', async () => {
      for (const badId of [undefined, null, 0, -3, 1.5, 'abc', '']) {
        const res = await handleCallTool({
          params: { name: 'zygo_resend_user_invite', arguments: { id: badId } }
        });
        expect(res.isError).toBe(true);
      }
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('handles API error responses (e.g. 404 or 429)', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 404,
        text: async () => 'User not found'
      });

      const res = await handleCallTool({
        params: { name: 'zygo_resend_user_invite', arguments: { id: 99 } }
      });

      expect(res.isError).toBe(true);
      expect(res.content[0].text).toContain('404');
    });
  });

  describe('zygo_create_user with send_invite', () => {
    it('passes send_invite boolean when explicitly provided', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          id: 10,
          email: 'silent@example.com',
          role: 'author',
          invite_email: { attempted: false, sent: false }
        })
      });

      const res = await handleCallTool({
        params: {
          name: 'zygo_create_user',
          arguments: { email: 'silent@example.com', send_invite: false }
        }
      });

      expect(res.isError).toBeUndefined();
      const [url, init] = mockFetch.mock.calls[0];
      expect(url).toMatch(/\/api\/admin\/users$/);
      expect(init.method).toBe('POST');
      expect(JSON.parse(init.body)).toEqual({
        email: 'silent@example.com',
        role: 'author',
        send_invite: false
      });
    });

    it('rejects non-boolean send_invite without calling API', async () => {
      const res = await handleCallTool({
        params: {
          name: 'zygo_create_user',
          arguments: { email: 'test@example.com', send_invite: 'yes' }
        }
      });

      expect(res.isError).toBe(true);
      expect(res.content[0].text).toContain('send_invite');
      expect(mockFetch).not.toHaveBeenCalled();
    });
  });

  describe('zygo_update_settings with email keys', () => {
    it('submits Cloudflare Email Service settings to POST /api/settings', async () => {
      const emailSettings = {
        email_enabled: 'true',
        email_from_address: 'noreply@example.com',
        email_from_name: 'Example CMS',
        email_cf_account_id: 'cf_acc_12345',
        email_api_key: 'cf_token_secret',
        email_notify_submissions: 'true',
        email_notify_to: 'inbox@example.com, sales@example.com'
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true })
      });

      const res = await handleCallTool({
        params: {
          name: 'zygo_update_settings',
          arguments: { settings: emailSettings }
        }
      });

      expect(res.isError).toBeUndefined();
      const [url, init] = mockFetch.mock.calls[0];
      expect(url).toMatch(/\/api\/settings$/);
      expect(init.method).toBe('POST');
      expect(JSON.parse(init.body)).toEqual({ settings: emailSettings });
    });

    it('returns isError: true when POST /api/settings fails', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 500,
        text: async () => 'Database write failed'
      });

      const res = await handleCallTool({
        params: {
          name: 'zygo_update_settings',
          arguments: { settings: { email_enabled: 'true' } }
        }
      });

      expect(res.isError).toBe(true);
      expect(res.content[0].text).toContain('500');
    });
  });
});
