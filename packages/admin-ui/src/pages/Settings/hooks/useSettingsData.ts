import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../../../utils/api';
import type {
  SettingsApiResponse,
  AiCrawlApiResponse,
  EmailStatusApiResponse,
  SendTestEmailResponse,
} from '../types';

export function useSettingsData() {
  const queryClient = useQueryClient();

  const query = useQuery<SettingsApiResponse>({
    queryKey: ['settings'],
    queryFn: async () => {
      const res = await apiFetch('/api/settings');
      if (!res.ok) throw new Error('Failed to fetch settings');
      return res.json();
    },
  });

  const aiCrawlQuery = useQuery<AiCrawlApiResponse>({
    queryKey: ['ai-crawl-settings'],
    queryFn: async () => {
      const res = await apiFetch('/api/cloudflare/ai-crawl');
      if (!res.ok) throw new Error('Failed to fetch AI crawl settings');
      return res.json();
    },
  });

  const emailStatusQuery = useQuery<EmailStatusApiResponse | null>({
    queryKey: ['email-status'],
    queryFn: async () => {
      try {
        const res = await apiFetch('/api/admin/email/status');
        if (!res.ok) return null;
        const data = await res.json();
        if (data && typeof data === 'object' && ('transport' in data || typeof data.configured === 'boolean')) {
          return data as EmailStatusApiResponse;
        }
        return null;
      } catch {
        return null;
      }
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (settings: Record<string, string>) => {
      const res = await apiFetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ settings }),
      });
      if (!res.ok) {
        let msg = 'Failed to save settings';
        try {
          const errData = await res.json();
          if (errData?.error || errData?.message) {
            msg = errData.error || errData.message;
          }
        } catch (_) {}
        throw new Error(msg);
      }
      return res.json();
    },
  });

  const updateAiCrawlMutation = useMutation({
    mutationFn: async (aiCrawl: {
      ai_bots_protection?: string;
      ai_search?: string;
      ai_training?: string;
      ai_user?: string;
    }) => {
      const res = await apiFetch('/api/cloudflare/ai-crawl', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(aiCrawl),
      });
      if (!res.ok) {
        let msg = 'Failed to update Cloudflare AI Crawl settings';
        try {
          const errData = await res.json();
          if (errData?.error || errData?.message) {
            msg = errData.error || errData.message;
          }
        } catch (_) {}
        throw new Error(msg);
      }
      return res.json();
    },
  });

  const clearCacheMutation = useMutation({
    mutationFn: async () => {
      const res = await apiFetch('/api/cache/clear', { method: 'POST' });
      if (!res.ok) {
        let msg = 'Failed to clear cache';
        try {
          const errData = await res.json();
          if (errData?.error || errData?.message) {
            msg = errData.error || errData.message;
          }
        } catch (_) {}
        throw new Error(msg);
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['settings'] });
    },
  });

  const sendTestEmailMutation = useMutation<SendTestEmailResponse, Error, string | undefined>({
    mutationFn: async (to?: string) => {
      const payload = to && to.trim() ? { to: to.trim() } : {};
      const res = await apiFetch('/api/admin/email/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        let msg = 'Failed to send test email';
        try {
          const errData = await res.json();
          if (errData?.error || errData?.message) {
            msg = errData.error || errData.message;
          }
        } catch (_) {}
        throw new Error(msg);
      }
      return res.json();
    },
  });

  return {
    clearCache: clearCacheMutation.mutate,
    isClearingCache: clearCacheMutation.isPending,
    clearCacheSuccess: clearCacheMutation.isSuccess,
    clearCacheError: clearCacheMutation.error?.message ?? null,
    data: query.data,
    isLoading: query.isLoading,
    aiCrawlData: aiCrawlQuery.data,
    isAiCrawlLoading: aiCrawlQuery.isLoading,
    emailStatus: emailStatusQuery.data ?? undefined,
    isEmailStatusLoading: emailStatusQuery.isLoading,
    sendTestEmail: sendTestEmailMutation.mutateAsync,
    isSendingTestEmail: sendTestEmailMutation.isPending,
    testEmailSuccess: sendTestEmailMutation.data ?? null,
    testEmailError: sendTestEmailMutation.error?.message ?? null,
    resetTestEmailState: sendTestEmailMutation.reset,
    isSaving: updateMutation.isPending || updateAiCrawlMutation.isPending,
    saveSettings: updateMutation.mutateAsync,
    saveAiCrawlSettings: updateAiCrawlMutation.mutateAsync,
    invalidate: () => {
      queryClient.invalidateQueries({ queryKey: ['settings'] });
      queryClient.invalidateQueries({ queryKey: ['ai-crawl-settings'] });
      queryClient.invalidateQueries({ queryKey: ['email-status'] });
    },
  };
}
