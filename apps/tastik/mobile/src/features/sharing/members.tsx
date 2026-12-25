import {
  useCancelInvitation,
  useInviting,
  useLeaveList,
  useList,
  usePendingInvitations,
  useRemoveCollaborator,
  useSession,
  useStopSharing,
} from "@tastik/client";
import { inviteSchema, type Invitation, type ListDetail, type Member } from "@tastik/contracts";
import { Stack } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { useIntegrations } from "../../integrations/provider.ts";
import {
  ActionScreen,
  Button,
  IconButton,
  MainAction,
  Row,
  Rows,
  Text,
  TextField,
  useLanguage,
  useAskFirst,
} from "../../ui/index.ts";
import { useLeaveScreenOf } from "../lists/open-list.ts";
import { ListNotLoaded } from "../lists/list-not-loaded.tsx";
import { changeProblem } from "../lists/problems.ts";
import { NameForm } from "../account/screens.tsx";

export function MembersScreen({ listId }: { listId: string }) {
  const { t } = useLanguage();
  const list = useList(listId);
  if (!list.data) return <ListNotLoaded load={list} title={t("sharing.title")} />;
  const detail = list.data;
  const owner = detail.role === "owner";

  return (
    <ActionScreen>
      <Stack.Screen options={{ title: t("sharing.title") }} />
      <Text variant="quiet">{detail.name}</Text>
      {owner ? <InviteForm listId={detail.id} /> : null}
      <Rows>
        {detail.members.map((member) => (
          <MemberRow key={member.id} list={detail} member={member} />
        ))}
        {owner ? <PendingInvitations listId={detail.id} /> : null}
      </Rows>
      {owner ? <StopSharing list={detail} /> : <LeaveList list={detail} />}
    </ActionScreen>
  );
}

function InviteForm({ listId }: { listId: string }) {
  const { t } = useLanguage();
  const { analytics } = useIntegrations();
  const inviting = useInviting(listId);
  const [email, setEmail] = useState("");
  const [invalid, setInvalid] = useState(false);

  if (inviting.unverified) return <Text variant="quiet">{t("sharing.verifyFirst")}</Text>;
  if (inviting.unnamed) {
    return <NameForm submit={t("sharing.nameContinue")} onSaved={() => undefined} />;
  }

  function type(value: string) {
    setEmail(value);
    setInvalid(false);
    inviting.startOver();
  }

  function invite() {
    const parsed = inviteSchema.safeParse({ email });
    inviting.startOver();
    setInvalid(!parsed.success);
    if (!parsed.success) return;
    inviting.send(parsed.data, () => {
      setEmail("");
      analytics.record("invitation_sent", {});
    });
  }

  const problem = invalid ? t("sharing.error.invalid_input") : changeProblem(t, inviting.error);
  return (
    <View className="gap-3">
      <TextField
        label={t("sharing.email")}
        keyboard="email"
        value={email}
        onChange={type}
        onSubmit={invite}
        error={problem}
      />
      <Text variant="quiet">
        {inviting.invited
          ? t("sharing.invited", { email: inviting.invited })
          : t("sharing.inviteDetail")}
      </Text>
      <MainAction label={t("sharing.invite")} onPress={invite} loading={inviting.sending} />
    </View>
  );
}

function MemberRow({ list, member }: { list: ListDetail; member: Member }) {
  const { t } = useLanguage();
  const askFirst = useAskFirst();
  const me = useSession().data?.account.id;
  const removal = useRemoveCollaborator();
  const shown = member.name || member.email;
  const removable = list.role === "owner" && member.role === "editor";

  function remove() {
    askFirst(
      t("sharing.removeTitle", { name: shown, list: list.name }),
      t("sharing.removeDetail"),
      {
        label: t("sharing.removeConfirm"),
        danger: true,
        onPress: () => removal.mutate({ listId: list.id, accountId: member.id }),
      },
    );
  }

  return (
    <Row>
      <View className="flex-1 gap-0.5 py-2 pl-1">
        <Text lines={1}>{member.id === me ? t("sharing.you", { name: shown }) : shown}</Text>
        {member.name ? (
          <Text variant="quiet" lines={1}>
            {member.email}
          </Text>
        ) : null}
        <Text variant="quiet">
          {t(member.role === "owner" ? "sharing.owner" : "sharing.editor")}
        </Text>
        <ChangeProblem error={removal.error} />
      </View>
      {removable ? (
        <IconButton icon="close" label={t("sharing.remove", { name: shown })} onPress={remove} />
      ) : null}
    </Row>
  );
}

function PendingInvitations({ listId }: { listId: string }) {
  const invitations = usePendingInvitations(listId);
  const pending = invitations.data ?? [];
  return pending.map((invitation) => (
    <PendingRow key={invitation.id} listId={listId} invitation={invitation} />
  ));
}

function PendingRow({ listId, invitation }: { listId: string; invitation: Invitation }) {
  const { t } = useLanguage();
  const cancellation = useCancelInvitation();
  return (
    <Row>
      <View className="flex-1 gap-0.5 py-2 pl-1">
        <Text lines={1}>{invitation.email}</Text>
        <Text variant="quiet">{t("sharing.pending")}</Text>
        <ChangeProblem error={cancellation.error} />
      </View>
      <IconButton
        icon="close"
        label={t("sharing.cancelInvitation", { email: invitation.email })}
        onPress={() => cancellation.mutate({ listId, invitationId: invitation.id })}
      />
    </Row>
  );
}

function StopSharing({ list }: { list: ListDetail }) {
  const { t } = useLanguage();
  const askFirst = useAskFirst();
  const stop = useStopSharing();
  if (!list.shared) return null;
  function confirm() {
    askFirst(t("sharing.stopTitle", { list: list.name }), t("sharing.stopDetail"), {
      label: t("sharing.stop"),
      danger: true,
      onPress: () => stop.mutate(list.id),
    });
  }
  return (
    <View className="gap-2">
      <ChangeProblem error={stop.error} />
      <Button kind="danger" label={t("sharing.stop")} onPress={confirm} />
    </View>
  );
}

function LeaveList({ list }: { list: ListDetail }) {
  const { t } = useLanguage();
  const askFirst = useAskFirst();
  const leaveScreen = useLeaveScreenOf(list.id);
  const leaving = useLeaveList();
  function confirm() {
    askFirst(t("sharing.leaveTitle", { list: list.name }), t("sharing.leaveDetail"), {
      label: t("sharing.leave"),
      danger: true,
      onPress: () => leaving.mutate(list.id, { onSuccess: leaveScreen }),
    });
  }
  return (
    <View className="gap-2">
      <ChangeProblem error={leaving.error} />
      <Button kind="danger" label={t("sharing.leave")} onPress={confirm} />
    </View>
  );
}

function ChangeProblem({ error }: { error: unknown }) {
  const { t } = useLanguage();
  const problem = changeProblem(t, error);
  return problem ? <Text variant="error">{problem}</Text> : null;
}
