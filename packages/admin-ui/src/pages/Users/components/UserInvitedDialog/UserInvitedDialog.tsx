import React, { useEffect, useState } from 'react';
import { Dialog, Box, Flex, TextArea, Button, Callout, Text } from '@radix-ui/themes';
import {
  CheckIcon,
  ClipboardCopyIcon,
  CheckCircledIcon,
  ExclamationTriangleIcon,
} from '@radix-ui/react-icons';
import type { InvitedUserForEmail } from '../../types';
import { generateInviteEmailTemplate } from '../../utils';

interface UserInvitedDialogProps {
  invitedUser: InvitedUserForEmail | null;
  onClose: () => void;
}

export const UserInvitedDialog: React.FC<UserInvitedDialogProps> = ({
  invitedUser,
  onClose,
}) => {
  const [copiedEmail, setCopiedEmail] = useState(false);

  const emailTemplate = invitedUser ? generateInviteEmailTemplate(invitedUser) : '';
  const inviteEmail = invitedUser?.inviteEmail;
  const wasSent = inviteEmail?.sent === true;
  const didFail = Boolean(inviteEmail?.attempted && !inviteEmail.sent);

  useEffect(() => {
    if (!copiedEmail) return;
    const timer = setTimeout(() => {
      if (typeof window !== 'undefined') setCopiedEmail(false);
    }, 2000);
    return () => clearTimeout(timer);
  }, [copiedEmail]);

  const handleCopyEmailTemplate = async () => {
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(emailTemplate);
        setCopiedEmail(true);
      }
    } catch {
      // Fallback
    }
  };

  return (
    <Dialog.Root
      open={invitedUser !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Dialog.Content style={{ maxWidth: 520 }}>
        <Dialog.Title>User Invited</Dialog.Title>

        {wasSent ? (
          <>
            <Callout.Root color="green" size="2" mb="3" role="status" data-testid="invite-email-sent-callout">
              <Callout.Icon>
                <CheckCircledIcon />
              </Callout.Icon>
              <Callout.Text>
                Invitation email sent automatically to {invitedUser?.email}.
              </Callout.Text>
            </Callout.Root>
            <Dialog.Description size="2" mb="3">
              You can also copy the invitation details below as a backup:
            </Dialog.Description>
          </>
        ) : didFail ? (
          <>
            <Callout.Root color="amber" size="2" mb="3" role="alert" data-testid="invite-email-failed-callout">
              <Callout.Icon>
                <ExclamationTriangleIcon />
              </Callout.Icon>
              <Callout.Text>
                User was added, but automatic email delivery failed:{' '}
                {inviteEmail?.error || 'Unable to send invitation email'}. Copy and send the invitation template below manually.
              </Callout.Text>
            </Callout.Root>
            <Dialog.Description size="2" mb="3">
              Copy and send them the pre-written invitation email below:
            </Dialog.Description>
          </>
        ) : (
          <Dialog.Description size="2" mb="4">
            The user has been added. You can copy and send them the pre-written invitation email below:
          </Dialog.Description>
        )}

        <Box mb="3">
          <TextArea
            rows={9}
            readOnly
            value={emailTemplate}
            style={{
              fontFamily: 'monospace',
              fontSize: '12px',
              resize: 'none',
              width: '100%',
            }}
            aria-label="Invitation Email Template"
          />
        </Box>

        {!wasSent && !didFail && (
          <Text size="1" color="gray" mb="4" style={{ display: 'block' }}>
            Tip: Connect an email sender in Settings → Email Sender to send user invitations automatically.
          </Text>
        )}

        <Flex gap="3" justify="between" align="center">
          <Button
            variant="surface"
            color={copiedEmail ? 'green' : 'cyan'}
            type="button"
            onClick={handleCopyEmailTemplate}
          >
            {copiedEmail ? (
              <>
                <CheckIcon width="18" height="18" /> Copied!
              </>
            ) : (
              <>
                <ClipboardCopyIcon width="18" height="18" /> Copy Template
              </>
            )}
          </Button>

          <Dialog.Close>
            <Button
              variant="solid"
              color="gray"
              type="button"
              onClick={onClose}
            >
              Done
            </Button>
          </Dialog.Close>
        </Flex>
      </Dialog.Content>
    </Dialog.Root>
  );
};
