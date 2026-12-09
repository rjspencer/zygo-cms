import React from 'react';
import { Box, Callout } from '@radix-ui/themes';
import { InfoCircledIcon, CheckCircledIcon, ExclamationTriangleIcon } from '@radix-ui/react-icons';
import { useUsersData } from './hooks/useUsersData';
import { useUsersState } from './hooks/useUsersState';
import { UsersHeader } from './components/UsersHeader/UsersHeader';
import { UsersTable } from './components/UsersTable/UsersTable';
import { InviteUserDialog } from './components/InviteUserDialog/InviteUserDialog';
import { EditUserDialog } from './components/EditUserDialog/EditUserDialog';
import { DeleteUserDialog } from './components/DeleteUserDialog/DeleteUserDialog';
import { UserInvitedDialog } from './components/UserInvitedDialog/UserInvitedDialog';
import { createGlobalUserTools } from '../../lib/webmcp';
import { useRegisterWebMCPTools } from '../../providers/WebMCPProvider';

export const Users: React.FC = () => {
  const userTools = React.useMemo(() => createGlobalUserTools(), []);
  useRegisterWebMCPTools(userTools, []);
  const {
    users,
    loading,
    fetchError,
    inviteMutation,
    editMutation,
    deleteMutation,
    resendInviteMutation,
  } = useUsersData({
    onInviteSuccess: (data, variables) => {
      userState.closeInviteModal();
      userState.setInvitedUserForEmail({
        email: variables.email,
        displayName:
          variables.display_name ||
          (data as any).displayName ||
          data.display_name ||
          '',
        role: variables.role || data.role || 'author',
        inviteEmail: data.invite_email,
      });
    },
    onEditSuccess: () => {
      userState.closeEditModal();
    },
    onDeleteSuccess: () => {
      userState.closeDeleteModal();
    },
  });

  const userState = useUsersState(users);

  return (
    <Box>
      <UsersHeader
        onInviteClick={() => {
          userState.openInviteModal();
          inviteMutation.reset();
        }}
      />

      {fetchError && (
        <Callout.Root color="red" size="2" mb="4">
          <Callout.Icon>
            <InfoCircledIcon />
          </Callout.Icon>
          <Callout.Text>{fetchError}</Callout.Text>
        </Callout.Root>
      )}

      {resendInviteMutation.isSuccess && resendInviteMutation.data && !resendInviteMutation.isPending && (
        <Callout.Root color="green" size="2" mb="4" role="status" data-testid="resend-invite-success">
          <Callout.Icon>
            <CheckCircledIcon />
          </Callout.Icon>
          <Callout.Text>
            Invitation email resent to {resendInviteMutation.data.email}.
          </Callout.Text>
        </Callout.Root>
      )}

      {resendInviteMutation.isError && !resendInviteMutation.isPending && (
        <Callout.Root color="red" size="2" mb="4" role="alert" data-testid="resend-invite-error">
          <Callout.Icon>
            <ExclamationTriangleIcon />
          </Callout.Icon>
          <Callout.Text>
            {(resendInviteMutation.error as Error)?.message || 'Failed to resend invite email'}
          </Callout.Text>
        </Callout.Root>
      )}

      <UsersTable
        search={userState.search}
        onSearchChange={userState.setSearch}
        loading={loading}
        users={userState.filteredUsers}
        onEditUser={(user) => {
          userState.openEditModal(user);
          editMutation.reset();
        }}
        onDeleteUser={(user) => {
          userState.openDeleteModal(user);
          deleteMutation.reset();
        }}
        onResendInvite={(user) => {
          resendInviteMutation.mutate(user.id);
        }}
        resendingUserId={
          resendInviteMutation.isPending ? (resendInviteMutation.variables ?? null) : null
        }
      />

      <InviteUserDialog
        open={userState.isInviteOpen}
        onOpenChange={(open) => {
          userState.setIsInviteOpen(open);
          if (open) inviteMutation.reset();
        }}
        onSubmit={(payload) => inviteMutation.mutate(payload)}
        isPending={inviteMutation.isPending}
        error={(inviteMutation.error as Error)?.message || null}
      />

      <EditUserDialog
        user={userState.userToEdit}
        onClose={userState.closeEditModal}
        onSubmit={(id, payload) => editMutation.mutate({ id, payload })}
        isPending={editMutation.isPending}
        error={(editMutation.error as Error)?.message || null}
      />

      <DeleteUserDialog
        user={userState.userToDelete}
        onClose={userState.closeDeleteModal}
        onConfirmDelete={(id) => deleteMutation.mutate(id)}
        isPending={deleteMutation.isPending}
        error={(deleteMutation.error as Error)?.message || null}
      />

      <UserInvitedDialog
        invitedUser={userState.invitedUserForEmail}
        onClose={userState.closeInvitedUserDialog}
      />
    </Box>
  );
};

export default Users;
