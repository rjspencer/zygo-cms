import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import { Theme } from '@radix-ui/themes';
import { FormProvider, useForm } from 'react-hook-form';
import { EmailSettingsCard } from './EmailSettingsCard';
import type {
  SettingsFormValues,
  EmailStatusApiResponse,
  SendTestEmailResponse,
} from '../types';

const defaultFormValues: SettingsFormValues = {
  siteTitle: 'My Test Site',
  canonicalOrigin: 'https://example.com',
  description: 'Test',
  analyticsEnabled: false,
  analyticsSiteTag: '',
  docsModeEnabled: false,
  docsPath: '/docs',
  siteLogo: '',
  siteLogoDark: '',
  siteFavicon: '',
  defaultOgImage: '',
  footerText: '',
  aiBotsProtection: 'disabled',
  aiSearch: 'disabled',
  aiTraining: 'disabled',
  aiUser: 'disabled',
  emailEnabled: false,
  emailFromAddress: '',
  emailFromName: '',
  emailCfAccountId: '',
  emailApiKey: '',
  emailNotifySubmissions: false,
  emailNotifyTo: '',
};

const baseStatus: EmailStatusApiResponse = {
  enabled: false,
  configured: false,
  transport: 'none',
  has_binding: false,
  has_api_key: false,
  api_key_source: 'none',
  has_account_id: false,
  account_id_source: 'none',
  from_address: '',
  from_name: '',
  notify_submissions: false,
  notify_to: '',
};

interface TestWrapperProps {
  initialValues?: Partial<SettingsFormValues>;
  emailStatus?: EmailStatusApiResponse;
  onSendTestEmail?: (to?: string) => Promise<SendTestEmailResponse>;
  isSendingTest?: boolean;
  testEmailSuccess?: SendTestEmailResponse | null;
  testEmailError?: string | null;
}

const TestWrapper: React.FC<TestWrapperProps> = ({
  initialValues,
  emailStatus = baseStatus,
  onSendTestEmail,
  isSendingTest = false,
  testEmailSuccess = null,
  testEmailError = null,
}) => {
  const methods = useForm<SettingsFormValues>({
    defaultValues: { ...defaultFormValues, ...initialValues },
  });

  return (
    <Theme>
      <FormProvider {...methods}>
        <EmailSettingsCard
          emailStatus={emailStatus}
          onSendTestEmail={onSendTestEmail}
          isSendingTest={isSendingTest}
          testEmailSuccess={testEmailSuccess}
          testEmailError={testEmailError}
        />
      </FormProvider>
    </Theme>
  );
};

describe('EmailSettingsCard', () => {
  it('renders Unconfigured status badge when email sender is not configured', () => {
    render(<TestWrapper emailStatus={baseStatus} />);

    const card = screen.getByTestId('email-settings-card');
    expect(card).not.toBeNull();
    expect(screen.getByTestId('email-status-badge').textContent).toBe('Unconfigured');
  });

  it('renders Binding Active status badge when binding is configured and enabled', () => {
    render(
      <TestWrapper
        emailStatus={{
          ...baseStatus,
          enabled: true,
          configured: true,
          transport: 'binding',
          has_binding: true,
          from_address: 'noreply@example.com',
          from_name: 'Zygo CMS',
        }}
        initialValues={{
          emailEnabled: true,
          emailFromAddress: 'noreply@example.com',
          emailFromName: 'Zygo CMS',
        }}
      />
    );

    expect(screen.getByTestId('email-status-badge').textContent).toBe('Binding Active');
  });

  it('renders API Active status badge when REST API transport is configured and enabled', () => {
    render(
      <TestWrapper
        emailStatus={{
          ...baseStatus,
          enabled: true,
          configured: true,
          transport: 'rest_api',
          has_api_key: true,
          api_key_source: 'settings',
          has_account_id: true,
          account_id_source: 'settings',
          from_address: 'noreply@example.com',
        }}
        initialValues={{
          emailEnabled: true,
          emailFromAddress: 'noreply@example.com',
          emailCfAccountId: 'acct-123',
          emailApiKey: '••••••••',
        }}
      />
    );

    expect(screen.getByTestId('email-status-badge').textContent).toBe('API Active');
  });

  it('renders Ready (Disabled) status badge when configured but master switch is disabled', () => {
    render(
      <TestWrapper
        emailStatus={{
          ...baseStatus,
          enabled: false,
          configured: true,
          transport: 'binding',
          has_binding: true,
          from_address: 'noreply@example.com',
        }}
        initialValues={{
          emailEnabled: false,
          emailFromAddress: 'noreply@example.com',
        }}
      />
    );

    expect(screen.getByTestId('email-status-badge').textContent).toBe('Ready (Disabled)');
  });

  it('shows binding detected callout when has_binding is true', () => {
    render(
      <TestWrapper
        emailStatus={{
          ...baseStatus,
          enabled: true,
          configured: true,
          transport: 'binding',
          has_binding: true,
          from_address: 'noreply@example.com',
        }}
      />
    );

    const cardText = screen.getByTestId('email-settings-card').textContent || '';
    expect(cardText).toMatch(/send_email|EMAIL.*binding|binding.*detected/i);
  });

  it('displays Worker secret/env source notes when credentials come from Worker environment', () => {
    render(
      <TestWrapper
        emailStatus={{
          ...baseStatus,
          enabled: true,
          configured: true,
          transport: 'rest_api',
          has_binding: false,
          has_api_key: true,
          api_key_source: 'secret',
          has_account_id: true,
          account_id_source: 'env',
          from_address: 'noreply@example.com',
        }}
      />
    );

    const cardText = screen.getByTestId('email-settings-card').textContent || '';
    expect(cardText).toMatch(/EMAIL_API_KEY|secret/i);
    expect(cardText).toMatch(/CF_ACCOUNT_ID|env/i);
  });

  it('updates form controls and associates accessibility labels with expected IDs', async () => {
    const user = userEvent.setup();
    render(
      <TestWrapper
        emailStatus={{
          ...baseStatus,
          has_binding: false,
        }}
      />
    );

    const enabledSwitch = screen.getByRole('switch', { name: /Enable Transactional Emails/i });
    expect(enabledSwitch.getAttribute('id')).toBe('settings-email-enabled-switch');
    expect(enabledSwitch.getAttribute('aria-checked')).toBe('false');
    await user.click(enabledSwitch);
    expect(enabledSwitch.getAttribute('aria-checked')).toBe('true');

    const fromAddressInput = screen.getByLabelText(/From Email Address/i) as HTMLInputElement;
    expect(fromAddressInput.getAttribute('id')).toBe('settings-email-from-address');
    await user.type(fromAddressInput, 'noreply@zygo.dev');
    expect(fromAddressInput.value).toBe('noreply@zygo.dev');

    const fromNameInput = screen.getByLabelText(/From Display Name/i) as HTMLInputElement;
    expect(fromNameInput.getAttribute('id')).toBe('settings-email-from-name');
    await user.type(fromNameInput, 'Zygo Editorial');
    expect(fromNameInput.value).toBe('Zygo Editorial');

    const accountIdInput = screen.getByLabelText(/Cloudflare Account ID/i) as HTMLInputElement;
    expect(accountIdInput.getAttribute('id')).toBe('settings-email-cf-account-id');
    await user.type(accountIdInput, 'cf-acct-98765');
    expect(accountIdInput.value).toBe('cf-acct-98765');

    const apiKeyInput = screen.getByLabelText(/Cloudflare Email API Token/i) as HTMLInputElement;
    expect(apiKeyInput.getAttribute('id')).toBe('settings-email-api-key');
    expect(apiKeyInput.getAttribute('type')).toBe('password');
    await user.type(apiKeyInput, 'cf-token-secret-xyz');
    expect(apiKeyInput.value).toBe('cf-token-secret-xyz');

    const notifySwitch = screen.getByRole('switch', { name: /Contact Form Email Alerts/i });
    expect(notifySwitch.getAttribute('id')).toBe('settings-email-notify-submissions-switch');
    expect(notifySwitch.getAttribute('aria-checked')).toBe('false');
    await user.click(notifySwitch);
    expect(notifySwitch.getAttribute('aria-checked')).toBe('true');

    const notifyToInput = screen.getByLabelText(/Notification Recipient Email/i) as HTMLInputElement;
    expect(notifyToInput.getAttribute('id')).toBe('settings-email-notify-to');
    await user.type(notifyToInput, 'ops@zygo.dev, editorial@zygo.dev');
    expect(notifyToInput.value).toBe('ops@zygo.dev, editorial@zygo.dev');
  });

  it('triggers onSendTestEmail with the entered recipient email address', async () => {
    const user = userEvent.setup();
    const onSendTestEmail = vi.fn().mockResolvedValue({
      success: true,
      to: 'qa@example.com',
      transport: 'binding',
      message_id: 'msg-test-01',
    });

    render(
      <TestWrapper
        emailStatus={{
          ...baseStatus,
          enabled: true,
          configured: true,
          transport: 'binding',
          has_binding: true,
          from_address: 'noreply@example.com',
        }}
        initialValues={{
          emailEnabled: true,
          emailFromAddress: 'noreply@example.com',
        }}
        onSendTestEmail={onSendTestEmail}
      />
    );

    const testRecipientInput = screen.getByLabelText(/Test Recipient Email/i) as HTMLInputElement;
    expect(testRecipientInput.getAttribute('id')).toBe('settings-email-test-recipient');
    await user.type(testRecipientInput, 'qa@example.com');
    expect(testRecipientInput.value).toBe('qa@example.com');

    const sendButton = screen.getByTestId('send-test-email-btn');
    expect(sendButton.textContent).toContain('Send Test Email');
    expect(sendButton.hasAttribute('disabled')).toBe(false);

    await user.click(sendButton);

    expect(onSendTestEmail).toHaveBeenCalledTimes(1);
    expect(onSendTestEmail).toHaveBeenCalledWith('qa@example.com');
  });

  it('shows sending state and disables button while test email is in flight', () => {
    render(
      <TestWrapper
        emailStatus={{
          ...baseStatus,
          enabled: true,
          configured: true,
          transport: 'binding',
          has_binding: true,
          from_address: 'noreply@example.com',
        }}
        isSendingTest={true}
      />
    );

    const sendButton = screen.getByTestId('send-test-email-btn');
    expect(sendButton.hasAttribute('disabled')).toBe(true);
    expect(sendButton.textContent).toContain('Sending');
  });

  it('displays email-test-success banner with role="status" when test email succeeds', () => {
    render(
      <TestWrapper
        emailStatus={{
          ...baseStatus,
          enabled: true,
          configured: true,
          transport: 'binding',
          has_binding: true,
          from_address: 'noreply@example.com',
        }}
        testEmailSuccess={{
          success: true,
          to: 'admin@example.com',
          transport: 'binding',
          message_id: 'msg-999',
        }}
      />
    );

    const statusBanner = screen.getByTestId('email-test-success');
    expect(statusBanner.getAttribute('role')).toBe('status');
    expect(statusBanner.textContent).toContain('admin@example.com');
    expect(screen.queryByTestId('email-test-error')).toBeNull();
  });

  it('displays email-test-error banner with role="alert" when test email fails', () => {
    render(
      <TestWrapper
        emailStatus={{
          ...baseStatus,
          enabled: true,
          configured: true,
          transport: 'rest_api',
          has_api_key: true,
          api_key_source: 'settings',
          has_account_id: true,
          account_id_source: 'settings',
          from_address: 'noreply@example.com',
        }}
        testEmailError="Domain not verified in Cloudflare Email Service"
      />
    );

    const errorBanner = screen.getByTestId('email-test-error');
    expect(errorBanner.getAttribute('role')).toBe('alert');
    expect(errorBanner.textContent).toContain('Domain not verified in Cloudflare Email Service');
    expect(screen.queryByTestId('email-test-success')).toBeNull();
  });
});
