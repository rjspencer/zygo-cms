import type { Meta, StoryObj } from '@storybook/react';
import '@radix-ui/themes/styles.css';
import { Theme, Box } from '@radix-ui/themes';
import { FormProvider, useForm } from 'react-hook-form';
import { EmailSettingsCard } from './EmailSettingsCard';
import type {
  SettingsFormValues,
  EmailStatusApiResponse,
  SendTestEmailResponse,
} from '../types';

const defaultFormValues: SettingsFormValues = {
  siteTitle: 'My Awesome Site',
  canonicalOrigin: 'https://example.com',
  description: 'Example site',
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

const unconfiguredStatus: EmailStatusApiResponse = {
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

const bindingActiveStatus: EmailStatusApiResponse = {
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

const apiActiveStatus: EmailStatusApiResponse = {
  enabled: true,
  configured: true,
  transport: 'rest_api',
  has_binding: false,
  has_api_key: true,
  api_key_source: 'settings',
  has_account_id: true,
  account_id_source: 'settings',
  from_address: 'hello@example.com',
  from_name: 'Editorial Team',
  notify_submissions: true,
  notify_to: 'alerts@example.com, admin@example.com',
};

const readyDisabledStatus: EmailStatusApiResponse = {
  enabled: false,
  configured: true,
  transport: 'binding',
  has_binding: true,
  has_api_key: false,
  api_key_source: 'none',
  has_account_id: false,
  account_id_source: 'none',
  from_address: 'noreply@example.com',
  from_name: 'Zygo CMS',
  notify_submissions: false,
  notify_to: '',
};

interface FormWrapperProps {
  initialValues?: Partial<SettingsFormValues>;
  emailStatus?: EmailStatusApiResponse;
  isSendingTest?: boolean;
  testEmailSuccess?: SendTestEmailResponse | null;
  testEmailError?: string | null;
}

const FormWrapper: React.FC<FormWrapperProps> = ({
  initialValues,
  emailStatus = unconfiguredStatus,
  isSendingTest = false,
  testEmailSuccess = null,
  testEmailError = null,
}) => {
  const methods = useForm<SettingsFormValues>({
    defaultValues: { ...defaultFormValues, ...initialValues },
  });

  const handleSendTestEmail = async (to?: string): Promise<SendTestEmailResponse> => ({
    success: true,
    to: to || 'admin@example.com',
    transport: emailStatus.transport === 'binding' ? 'binding' : 'rest_api',
    message_id: 'msg_story_preview_123',
  });

  return (
    <Theme appearance="light" accentColor="cyan" radius="medium">
      <FormProvider {...methods}>
        <Box style={{ maxWidth: '800px', margin: '20px auto' }}>
          <EmailSettingsCard
            emailStatus={emailStatus}
            onSendTestEmail={handleSendTestEmail}
            isSendingTest={isSendingTest}
            testEmailSuccess={testEmailSuccess}
            testEmailError={testEmailError}
          />
        </Box>
      </FormProvider>
    </Theme>
  );
};

const meta = {
  title: 'Settings/EmailSettingsCard',
  component: EmailSettingsCard,
  parameters: {
    layout: 'padded',
  },
} satisfies Meta<typeof EmailSettingsCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Unconfigured: Story = {
  render: () => <FormWrapper emailStatus={unconfiguredStatus} />,
};

export const BindingActive: Story = {
  render: () => (
    <FormWrapper
      emailStatus={bindingActiveStatus}
      initialValues={{
        emailEnabled: true,
        emailFromAddress: 'noreply@example.com',
        emailFromName: 'Zygo CMS',
        emailNotifySubmissions: true,
        emailNotifyTo: 'team@example.com',
      }}
    />
  ),
};

export const ApiActive: Story = {
  render: () => (
    <FormWrapper
      emailStatus={apiActiveStatus}
      initialValues={{
        emailEnabled: true,
        emailFromAddress: 'hello@example.com',
        emailFromName: 'Editorial Team',
        emailCfAccountId: 'cf-account-0123456789abcdef',
        emailApiKey: '••••••••',
        emailNotifySubmissions: true,
        emailNotifyTo: 'alerts@example.com, admin@example.com',
      }}
    />
  ),
};

export const ReadyDisabled: Story = {
  render: () => (
    <FormWrapper
      emailStatus={readyDisabledStatus}
      initialValues={{
        emailEnabled: false,
        emailFromAddress: 'noreply@example.com',
        emailFromName: 'Zygo CMS',
        emailNotifySubmissions: false,
        emailNotifyTo: '',
      }}
    />
  ),
};

export const TestEmailSent: Story = {
  render: () => (
    <FormWrapper
      emailStatus={bindingActiveStatus}
      initialValues={{
        emailEnabled: true,
        emailFromAddress: 'noreply@example.com',
        emailFromName: 'Zygo CMS',
        emailNotifySubmissions: true,
        emailNotifyTo: 'team@example.com',
      }}
      testEmailSuccess={{
        success: true,
        to: 'admin@example.com',
        transport: 'binding',
        message_id: 'msg_cf_987654321',
      }}
    />
  ),
};

export const TestEmailError: Story = {
  render: () => (
    <FormWrapper
      emailStatus={apiActiveStatus}
      initialValues={{
        emailEnabled: true,
        emailFromAddress: 'hello@example.com',
        emailFromName: 'Editorial Team',
        emailCfAccountId: 'cf-account-0123456789abcdef',
        emailApiKey: '••••••••',
      }}
      testEmailError="Sender domain is not verified in Cloudflare Email Service."
    />
  ),
};
