import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { WebMCPRegistry } from '../lib/webmcp/registry';
import { createGlobalEmailTools } from '../lib/webmcp/emailTools';
import * as apiModule from '../utils/api';

describe('WebMCP Email Service Tools (createGlobalEmailTools)', () => {
  let registry: WebMCPRegistry;
  let apiFetchSpy: any;

  const mockEmailStatus = {
    enabled: true,
    configured: true,
    transport: 'binding',
    has_binding: true,
    has_api_key: false,
    api_key_source: 'none',
    has_account_id: false,
    account_id_source: 'none',
    from_address: 'noreply@example.com',
    from_name: 'Zygo CMS',
    notify_submissions: true,
    notify_to: 'team@example.com',
  };

  beforeEach(() => {
    vi.restoreAllMocks();
    registry = new WebMCPRegistry();
    registry.registerTools(createGlobalEmailTools());
    apiFetchSpy = vi.spyOn(apiModule, 'apiFetch');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('registers get_email_status and send_test_email with strict input schemas', () => {
    const tools = createGlobalEmailTools();
    expect(tools).toHaveLength(2);

    const names = registry.getTools().map((t) => t.name);
    expect(names).toEqual(expect.arrayContaining(['get_email_status', 'send_test_email']));

    const statusTool = registry.getTool('get_email_status');
    expect(statusTool?.inputSchema.type).toBe('object');
    expect(statusTool?.inputSchema.additionalProperties).toBe(false);

    const testTool = registry.getTool('send_test_email');
    expect(testTool?.inputSchema.type).toBe('object');
    expect(testTool?.inputSchema.additionalProperties).toBe(false);
    expect((testTool?.inputSchema.properties?.to as any)?.type).toBe('string');
  });

  describe('get_email_status', () => {
    it('fetches current email service configuration status from GET /api/admin/email/status', async () => {
      apiFetchSpy.mockResolvedValueOnce(
        new Response(JSON.stringify(mockEmailStatus), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );

      const res = await registry.callTool('get_email_status', {});
      expect(res.isError).toBeFalsy();
      expect(res.toolResult).toEqual(mockEmailStatus);
      expect(res.content[0].text).toContain('noreply@example.com');
      expect(apiFetchSpy).toHaveBeenCalledWith('/api/admin/email/status');
    });

    it('surfaces HTTP errors gracefully', async () => {
      apiFetchSpy.mockResolvedValueOnce(
        new Response(JSON.stringify({ error: 'Admin access required' }), {
          status: 403,
          statusText: 'Forbidden',
        })
      );

      const res = await registry.callTool('get_email_status', {});
      expect(res.isError).toBe(true);
      expect(res.content[0].text).toContain('Admin access required');
    });

    it('surfaces network failures gracefully', async () => {
      apiFetchSpy.mockRejectedValueOnce(new Error('Network unavailable'));

      const res = await registry.callTool('get_email_status', {});
      expect(res.isError).toBe(true);
      expect(res.content[0].text).toContain('Network unavailable');
    });
  });

  describe('send_test_email', () => {
    it('sends a test email to an explicit recipient via POST /api/admin/email/test', async () => {
      const apiResponse = {
        success: true,
        to: 'recipient@example.com',
        transport: 'binding',
        message_id: 'msg-cf-123',
      };
      apiFetchSpy.mockResolvedValueOnce(
        new Response(JSON.stringify(apiResponse), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );

      const res = await registry.callTool('send_test_email', { to: 'recipient@example.com' });
      expect(res.isError).toBeFalsy();
      expect(res.toolResult).toEqual(apiResponse);

      const [url, init] = apiFetchSpy.mock.calls[0];
      expect(url).toBe('/api/admin/email/test');
      expect(init?.method).toBe('POST');
      expect(JSON.parse(String(init?.body))).toEqual({ to: 'recipient@example.com' });
    });

    it('sends a test email without a recipient so backend defaults to current admin email', async () => {
      const apiResponse = {
        success: true,
        to: 'admin@example.com',
        transport: 'rest_api',
        message_id: 'msg-cf-456',
      };
      apiFetchSpy.mockResolvedValueOnce(
        new Response(JSON.stringify(apiResponse), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );

      const res = await registry.callTool('send_test_email', {});
      expect(res.isError).toBeFalsy();
      expect(res.toolResult).toEqual(apiResponse);

      const [url, init] = apiFetchSpy.mock.calls[0];
      expect(url).toBe('/api/admin/email/test');
      expect(init?.method).toBe('POST');
      expect(JSON.parse(String(init?.body || '{}'))).toEqual({});
    });

    it('surfaces delivery and configuration errors from the API', async () => {
      apiFetchSpy.mockResolvedValueOnce(
        new Response(JSON.stringify({ error: 'Email service is not configured' }), {
          status: 400,
          statusText: 'Bad Request',
        })
      );

      const res = await registry.callTool('send_test_email', { to: 'qa@example.com' });
      expect(res.isError).toBe(true);
      expect(res.content[0].text).toContain('Email service is not configured');
    });

    it('handles rate limit (429) responses gracefully', async () => {
      apiFetchSpy.mockResolvedValueOnce(
        new Response(JSON.stringify({ error: 'Too many test email requests' }), {
          status: 429,
          statusText: 'Too Many Requests',
        })
      );

      const res = await registry.callTool('send_test_email', {});
      expect(res.isError).toBe(true);
      expect(res.content[0].text).toContain('Too many test email requests');
    });
  });
});
