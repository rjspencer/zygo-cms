import React, { useState } from 'react';
import { Card, Flex, Box, Heading, Text, Switch, TextField, Button, Callout, Badge, Separator } from '@radix-ui/themes';
import {
  EnvelopeClosedIcon,
  InfoCircledIcon,
  CheckCircledIcon,
  ExclamationTriangleIcon,
  PaperPlaneIcon,
} from '@radix-ui/react-icons';
import { Controller, useFormContext } from 'react-hook-form';
import type { SettingsFormValues, EmailStatusApiResponse, SendTestEmailResponse } from '../types';

export interface EmailSettingsCardProps {
  emailStatus?: EmailStatusApiResponse;
  onSendTestEmail?: (to?: string) => Promise<SendTestEmailResponse>;
  isSendingTest?: boolean;
  testEmailSuccess?: SendTestEmailResponse | null;
  testEmailError?: string | null;
}

function getStatusBadge(
  emailStatus: EmailStatusApiResponse | undefined,
  emailEnabled: boolean,
  emailFromAddress: string
): { label: string; color: 'green' | 'gray' | 'amber' } {
  if (emailStatus?.has_binding && emailEnabled && emailFromAddress.trim().length > 0) {
    return { label: 'Binding Active', color: 'green' };
  }
  if (!emailStatus?.has_binding && emailStatus?.configured && emailEnabled) {
    return { label: 'API Active', color: 'green' };
  }
  if (emailStatus?.configured && !emailEnabled) {
    return { label: 'Ready (Disabled)', color: 'gray' };
  }
  return { label: 'Unconfigured', color: 'amber' };
}

export const EmailSettingsCard: React.FC<EmailSettingsCardProps> = ({
  emailStatus,
  onSendTestEmail,
  isSendingTest = false,
  testEmailSuccess = null,
  testEmailError = null,
}) => {
  const { control, register, watch } = useFormContext<SettingsFormValues>();
  const [testRecipient, setTestRecipient] = useState('');

  const emailEnabled = Boolean(watch('emailEnabled'));
  const emailFromAddress = watch('emailFromAddress') || '';
  const statusBadge = getStatusBadge(emailStatus, emailEnabled, emailFromAddress);

  const handleSendTest = async () => {
    if (!onSendTestEmail) return;
    try {
      await onSendTestEmail(testRecipient.trim() || undefined);
    } catch {
      // Error feedback is managed via testEmailError prop
    }
  };

  return (
    <Card size="2" data-testid="email-settings-card">
      <Flex direction="column" gap="4">
        <Box>
          <Flex align="center" gap="2" mb="1" wrap="wrap">
            <Heading size="3">Email Sender (Cloudflare Email Service)</Heading>
            <Badge color={statusBadge.color} size="1" data-testid="email-status-badge">
              {statusBadge.label}
            </Badge>
          </Flex>
          <Text id="email-card-description" size="2" color="gray">
            Deliver automated user invitations and contact form alerts natively through Cloudflare Email Service.
          </Text>
        </Box>

        {emailStatus?.has_binding ? (
          <Callout.Root color="green" size="2">
            <Callout.Icon><CheckCircledIcon /></Callout.Icon>
            <Callout.Text>
              Native Workers <code>[[send_email]]</code> binding (<code>EMAIL</code>) is active. Emails send directly via Cloudflare without requiring an API token.
            </Callout.Text>
          </Callout.Root>
        ) : (
          <Callout.Root color="amber" size="2">
            <Callout.Icon><InfoCircledIcon /></Callout.Icon>
            <Callout.Text>
              No Workers <code>[[send_email]] name = &quot;EMAIL&quot;</code> binding detected. Provide your Cloudflare Account ID and Email Sending API Token below, or configure the native binding in <code>wrangler.toml</code>.
            </Callout.Text>
          </Callout.Root>
        )}

        <Flex justify="between" align="center" gap="4" p="3" style={{ background: 'var(--gray-a2)', borderRadius: 'var(--radius-3)' }}>
          <Flex gap="3" align="center">
            <EnvelopeClosedIcon width="20" height="20" style={{ color: 'var(--accent-11)', flexShrink: 0 }} />
            <Box>
              <Text as="label" htmlFor="settings-email-enabled-switch" size="2" weight="bold" style={{ display: 'block', cursor: 'pointer' }}>
                Enable Transactional Emails
              </Text>
              <Text id="settings-email-enabled-description" size="1" color="gray">
                Automatically send onboarding invitations when users are created and alert admins on contact form submissions.
              </Text>
            </Box>
          </Flex>
          <Controller
            control={control}
            name="emailEnabled"
            render={({ field }) => (
              <Switch
                id="settings-email-enabled-switch"
                aria-label="Enable Transactional Emails"
                aria-describedby="settings-email-enabled-description"
                checked={field.value}
                onCheckedChange={field.onChange}
              />
            )}
          />
        </Flex>

        <Flex gap="4" wrap="wrap">
          <Box style={{ flex: '1 1 240px' }}>
            <Text as="label" htmlFor="settings-email-from-address" size="2" weight="bold" mb="1" style={{ display: 'block' }}>
              From Email Address
            </Text>
            <TextField.Root
              id="settings-email-from-address"
              type="email"
              aria-describedby="settings-email-from-address-desc"
              placeholder="noreply@example.com"
              {...register('emailFromAddress')}
            />
            <Text id="settings-email-from-address-desc" size="1" color="gray" mt="1" style={{ display: 'block' }}>
              Must be a verified sender on a domain onboarded to Cloudflare Email Sending.
            </Text>
          </Box>

          <Box style={{ flex: '1 1 240px' }}>
            <Text as="label" htmlFor="settings-email-from-name" size="2" weight="bold" mb="1" style={{ display: 'block' }}>
              From Display Name
            </Text>
            <TextField.Root
              id="settings-email-from-name"
              aria-describedby="settings-email-from-name-desc"
              placeholder="Zygo CMS"
              {...register('emailFromName')}
            />
            <Text id="settings-email-from-name-desc" size="1" color="gray" mt="1" style={{ display: 'block' }}>
              Optional display name shown in recipients&apos; inboxes (defaults to Site Title).
            </Text>
          </Box>
        </Flex>

        <Flex gap="4" wrap="wrap">
          <Box style={{ flex: '1 1 240px' }}>
            <Text as="label" htmlFor="settings-email-cf-account-id" size="2" weight="bold" mb="1" style={{ display: 'block' }}>
              Cloudflare Account ID
            </Text>
            <TextField.Root
              id="settings-email-cf-account-id"
              aria-describedby="settings-email-cf-account-id-desc"
              placeholder="e.g. a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6"
              {...register('emailCfAccountId')}
            />
            <Text id="settings-email-cf-account-id-desc" size="1" color="gray" mt="1" style={{ display: 'block' }}>
              {emailStatus?.account_id_source === 'env'
                ? 'Provided by Worker environment variable (CF_ACCOUNT_ID). Enter a value here to override.'
                : 'Required for REST API transport when no [[send_email]] binding is attached.'}
            </Text>
          </Box>

          <Box style={{ flex: '1 1 240px' }}>
            <Text as="label" htmlFor="settings-email-api-key" size="2" weight="bold" mb="1" style={{ display: 'block' }}>
              Cloudflare Email API Token
            </Text>
            <TextField.Root
              id="settings-email-api-key"
              type="password"
              autoComplete="new-password"
              aria-describedby="settings-email-api-key-desc"
              placeholder={emailStatus?.has_api_key ? '••••••••' : 'Paste API Token (Email Sending: Edit)'}
              {...register('emailApiKey')}
            />
            <Text id="settings-email-api-key-desc" size="1" color="gray" mt="1" style={{ display: 'block' }}>
              {emailStatus?.api_key_source === 'secret'
                ? 'Provided by Worker secret (EMAIL_API_KEY). Enter a value here to override.'
                : 'API token with Account → Email Sending: Edit permission. Masked after saving.'}
            </Text>
          </Box>
        </Flex>

        <Separator size="4" />

        <Flex direction="column" gap="3">
          <Flex justify="between" align="center" gap="4">
            <Box style={{ flex: 1 }}>
              <Text as="label" htmlFor="settings-email-notify-submissions-switch" size="2" weight="bold" style={{ display: 'block', cursor: 'pointer' }}>
                Contact Form Email Alerts
              </Text>
              <Text id="settings-email-notify-submissions-desc" size="1" color="gray">
                Send an email notification with Reply-To set to the visitor when a public contact form is submitted.
              </Text>
            </Box>
            <Controller
              control={control}
              name="emailNotifySubmissions"
              render={({ field }) => (
                <Switch
                  id="settings-email-notify-submissions-switch"
                  aria-label="Contact Form Email Alerts"
                  aria-describedby="settings-email-notify-submissions-desc"
                  checked={field.value}
                  onCheckedChange={field.onChange}
                />
              )}
            />
          </Flex>

          <Box>
            <Text as="label" htmlFor="settings-email-notify-to" size="2" weight="bold" mb="1" style={{ display: 'block' }}>
              Notification Recipient Email(s)
            </Text>
            <TextField.Root
              id="settings-email-notify-to"
              aria-describedby="settings-email-notify-to-desc"
              placeholder="admin@example.com, team@example.com"
              {...register('emailNotifyTo')}
            />
            <Text id="settings-email-notify-to-desc" size="1" color="gray" mt="1" style={{ display: 'block' }}>
              Comma-separated list of email addresses to receive contact form submission alerts.
            </Text>
          </Box>
        </Flex>

        <Separator size="4" />

        <Flex direction="column" gap="3">
          <Box>
            <Text as="label" htmlFor="settings-email-test-recipient" size="2" weight="bold" mb="1" style={{ display: 'block' }}>
              Test Recipient Email
            </Text>
            <Flex gap="2" align="center" wrap="wrap">
              <Box style={{ flex: '1 1 240px' }}>
                <TextField.Root
                  id="settings-email-test-recipient"
                  type="email"
                  aria-label="Test Recipient Email"
                  placeholder="Leave blank to send to your admin email"
                  value={testRecipient}
                  onChange={(e) => setTestRecipient(e.target.value)}
                />
              </Box>
              <Button
                type="button"
                variant="soft"
                onClick={handleSendTest}
                disabled={!onSendTestEmail || isSendingTest}
                data-testid="send-test-email-btn"
              >
                <PaperPlaneIcon width="15" height="15" />
                {isSendingTest ? 'Sending...' : 'Send Test Email'}
              </Button>
            </Flex>
          </Box>

          {testEmailSuccess && !isSendingTest && (
            <Callout.Root color="green" size="1" role="status" data-testid="email-test-success">
              <Callout.Icon><CheckCircledIcon /></Callout.Icon>
              <Callout.Text>
                Test email sent to {testEmailSuccess.to} via{' '}
                {testEmailSuccess.transport === 'binding' ? 'Workers binding' : 'Cloudflare REST API'}.
              </Callout.Text>
            </Callout.Root>
          )}

          {testEmailError && !isSendingTest && (
            <Callout.Root color="red" size="1" role="alert" data-testid="email-test-error">
              <Callout.Icon><ExclamationTriangleIcon /></Callout.Icon>
              <Callout.Text>{testEmailError}</Callout.Text>
            </Callout.Root>
          )}
        </Flex>
      </Flex>
    </Card>
  );
};
