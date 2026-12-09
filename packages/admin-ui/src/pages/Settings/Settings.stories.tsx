import type { Meta, StoryObj } from '@storybook/react';
import '@radix-ui/themes/styles.css';
import { Settings } from './Settings';
import { Theme } from '@radix-ui/themes';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import type { SettingsApiResponse, EmailStatusApiResponse } from './types';

const defaultEmailStatus: EmailStatusApiResponse = {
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

const createQueryClient = (
  settingsData?: SettingsApiResponse,
  emailStatus: EmailStatusApiResponse = defaultEmailStatus
) => {
  const client = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        staleTime: Infinity,
        refetchOnMount: false,
        refetchOnWindowFocus: false,
      },
    },
  });
  if (settingsData) {
    client.setQueryData(['settings'], settingsData);
  }
  client.setQueryData(['ai-crawl-settings'], {
    configured: true,
    ai_bots_protection: 'disabled',
    ai_search: 'disabled',
    ai_training: 'disabled',
    ai_user: 'disabled',
  });
  client.setQueryData(['email-status'], emailStatus);
  return client;
};

const renderWithRouter = (
  story: React.ReactNode,
  settingsData?: SettingsApiResponse,
  emailStatus?: EmailStatusApiResponse
) => {
  const router = createMemoryRouter([
    {
      path: '/',
      element: (
        <Theme appearance="light" accentColor="cyan" radius="medium">
          <QueryClientProvider client={createQueryClient(settingsData, emailStatus)}>
            {story}
          </QueryClientProvider>
        </Theme>
      ),
    },
  ]);
  return <RouterProvider router={router} />;
};

const meta = {
  title: 'Pages/Settings',
  component: Settings,
  parameters: {
    layout: 'padded',
  },
} satisfies Meta<typeof Settings>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  decorators: [
    (Story) =>
      renderWithRouter(<Story />, {
        site_title: 'My Awesome Zygo Site',
        canonical_origin: 'https://example.com',
        description: 'A blazing-fast edge CMS built with Cloudflare and Rust.',
        analytics_enabled: 'false',
        analytics_site_tag: '',
        docs_mode_enabled: 'false',
        docs_path: '/docs',
        site_logo: '',
        site_logo_dark: '',
        site_favicon: '',
        default_og_image: '',
        footer_text: '',
      }),
  ],
};

export const WithBrandingConfigured: Story = {
  decorators: [
    (Story) =>
      renderWithRouter(<Story />, {
        site_title: 'My Awesome Zygo Site',
        canonical_origin: 'https://example.com',
        description: 'A blazing-fast edge CMS built with Cloudflare and Rust.',
        analytics_enabled: 'false',
        analytics_site_tag: '',
        docs_mode_enabled: 'false',
        docs_path: '/docs',
        site_logo: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=120&auto=format&fit=crop&q=80',
        site_logo_dark: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=120&auto=format&fit=crop&q=80',
        site_favicon: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=32&auto=format&fit=crop&q=80',
        default_og_image: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=600&auto=format&fit=crop&q=80',
        footer_text: '© 2026 Zygo CMS. All rights reserved.',
      }),
  ],
};

export const DocsModeActive: Story = {
  decorators: [
    (Story) =>
      renderWithRouter(<Story />, {
        site_title: 'Documentation Portal',
        canonical_origin: 'https://docs.example.com',
        description: 'Comprehensive guides and API reference.',
        analytics_enabled: 'false',
        analytics_site_tag: '',
        docs_mode_enabled: 'true',
        docs_path: '/documentation',
      }),
  ],
};

export const AnalyticsActive: Story = {
  decorators: [
    (Story) =>
      renderWithRouter(<Story />, {
        site_title: 'Production Blog',
        canonical_origin: 'https://blog.example.com',
        description: 'Tech articles and developer tutorials.',
        analytics_enabled: 'true',
        analytics_site_tag: 'cf-site-tag-demo-12345',
        docs_mode_enabled: 'false',
        docs_path: '/docs',
      }),
  ],
};

export const Empty: Story = {
  decorators: [
    (Story) =>
      renderWithRouter(<Story />, {
        site_title: '',
        canonical_origin: '',
        description: '',
        analytics_enabled: 'false',
        analytics_site_tag: '',
        docs_mode_enabled: 'false',
        docs_path: '/docs',
      }),
  ],
};

export const EmailConfigured: Story = {
  decorators: [
    (Story) =>
      renderWithRouter(
        <Story />,
        {
          site_title: 'Zygo Publication',
          canonical_origin: 'https://zygo.example.com',
          description: 'Edge-first CMS with Cloudflare Email Service.',
          analytics_enabled: 'false',
          analytics_site_tag: '',
          docs_mode_enabled: 'false',
          docs_path: '/docs',
          email_enabled: 'true',
          email_from_address: 'noreply@zygo.example.com',
          email_from_name: 'Zygo Publication',
          email_cf_account_id: 'cf-acct-0123456789abcdef',
          email_api_key: '••••••••',
          email_notify_submissions: 'true',
          email_notify_to: 'editors@zygo.example.com',
        },
        {
          enabled: true,
          configured: true,
          transport: 'binding',
          has_binding: true,
          has_api_key: true,
          api_key_source: 'settings',
          has_account_id: true,
          account_id_source: 'settings',
          from_address: 'noreply@zygo.example.com',
          from_name: 'Zygo Publication',
          notify_submissions: true,
          notify_to: 'editors@zygo.example.com',
        }
      ),
  ],
};
