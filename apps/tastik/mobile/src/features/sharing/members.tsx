import {
  useCancelInvitation,
  useInvite,
  useLeaveList,
  useList,
  usePendingInvitations,
  useRemoveCollaborator,
  useSession,
  useStopSharing,
} from "@tastik/client";
import { inviteSchema, type Invitation, type ListDetail, type Member } from "@tastik/contracts";
import { Stack, useRouter } from "expo-router";
import { useState } from "react";
import { Alert, View } from "react-native";
import {
  Button,
  ErrorState,
  FormScreen,
  IconButton,
  Loading,
  Row,
  Rows,
  Text,
  TextField,
  useLanguage,
} from "../../ui/index.ts";
import { problemMessage } from "../lists/problems.ts";
import { NameForm } from "./display-name.tsx";

export function MembersScreen({ listId }: { listId: string }) {
  const { t } = useLanguage();
  const router = useRouter();
  const list = useList(listId);
  if (list.isPending) return <Loading label={t("sharing.title")} />;
  if (!list.data) {
    return (
      <ErrorState
        title={problemMessage(t, list.error)}
        retryLabel={t("app.retry")}
        onRetry={() => router.dismissTo("/")}
      />
    );
  }
  const detail = list.data;
  const owner = detail.role === "owner";

  return (
    <FormScreen>
      <Stack.Screen options={{ title: t("sharing.title") }} />
      <Text variant="quiet">{detail.name}</Text>
      {owner ? <InviteForm listId={detail.id} /> : null}
      <Rows>
        {detail.members.map((member, index) => (
          <MemberRow
            key={member.id}
            list={detail}
            member={member}
            last={index === detail.members.length - 1 && !owner}
          />
        ))}
        {owner ? <PendingInvitations listId={detail.id} /> : null}
      </Rows>
      {owner ? <StopSharing list={detail} /> : <LeaveList list={detail} />}
    </FormScreen>
  );
}

function InviteForm({ listId }: { listId: string }) {
  const { t } = useLanguage();
  const account = useSession().data?.account;
  const invitation = useInvite();
  const [email, setEmail] = useState("");
  const [invalid, setInvalid] = useState(false);
  const [invited, setInvited] = useState<string>();

  if (account && !account.emailVerified) {
    return <Text variant="quiet">{t("sharing.verifyFirst")}</Text>;
  }
  if (account?.name === "") {
    return <NameForm submit={t("sharing.nameContinue")} onSaved={() => undefined} />;
  }

  function invite() {
    const parsed = inviteSchema.safeParse({ email });
    setInvalid(!parsed.success);
    setInvited(undefined);
    if (!parsed.success) return;
    invitation.mutate(
      { listId, invite: parsed.data },
      {
        onSuccess: (sent) => {
          setEmail("");
          setInvited(sent.email);
        },
      },
    );
  }

  const problem = invalid
    ? t("sharing.error.invalid_input")
    : invitation.isError
      ? problemMessage(t, invitation.error, "lists.saveFailure")
      : undefined;
  return (
    <View className="gap-3">
      <TextField
        label={t("sharing.email")}
        keyboard="email"
        value={email}
        onChange={(value) => {
          setEmail(value);
          setInvalid(false);
          setInvited(undefined);
          invitation.reset();
        }}
        onSubmit={invite}
        error={problem}
      />
      <Text variant="quiet">
        {invited ? t("sharing.invited", { email: invited }) : t("sharing.inviteDetail")}
      </Text>
      <Button label={t("sharing.invite")} onPress={invite} disabled={invitation.isPending} />
    </View>
  );
}

function MemberRow({ list, member, last }: { list: ListDetail; member: Member; last: boolean }) {
  const { t } = useLanguage();
  const me = useSession().data?.account.id;
  const removal = useRemoveCollaborator();
  const shown = member.name || member.email;
  const removable = list.role === "owner" && member.role === "editor";

  function remove() {
    Alert.alert(
      t("sharing.removeTitle", { name: shown, list: list.name }),
      t("sharing.removeDetail"),
      [
        { text: t("list.cancel"), style: "cancel" },
        {
          text: t("sharing.removeConfirm"),
          style: "destructive",
          onPress: () => removal.mutate({ listId: list.id, accountId: member.id }),
        },
      ],
    );
  }

  return (
    <Row last={last}>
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
        {removal.isError ? (
          <Text variant="error">{problemMessage(t, removal.error, "lists.saveFailure")}</Text>
        ) : null}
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
  return pending.map((invitation, index) => (
    <PendingRow
      key={invitation.id}
      listId={listId}
      invitation={invitation}
      last={index === pending.length - 1}
    />
  ));
}

function PendingRow({
  listId,
  invitation,
  last,
}: {
  listId: string;
  invitation: Invitation;
  last: boolean;
}) {
  const { t } = useLanguage();
  const cancellation = useCancelInvitation();
  return (
    <Row last={last}>
      <View className="flex-1 gap-0.5 py-2 pl-1">
        <Text lines={1}>{invitation.email}</Text>
        <Text variant="quiet">{t("sharing.pending")}</Text>
        {cancellation.isError ? (
          <Text variant="error">{problemMessage(t, cancellation.error, "lists.saveFailure")}</Text>
        ) : null}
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
  const stop = useStopSharing();
  if (!list.shared) return null;
  function confirm() {
    Alert.alert(t("sharing.stopTitle", { list: list.name }), t("sharing.stopDetail"), [
      { text: t("list.cancel"), style: "cancel" },
      { text: t("sharing.stop"), style: "destructive", onPress: () => stop.mutate(list.id) },
    ]);
  }
  return (
    <View className="gap-2">
      {stop.isError ? (
        <Text variant="error">{problemMessage(t, stop.error, "lists.saveFailure")}</Text>
      ) : null}
      <Button kind="danger" label={t("sharing.stop")} onPress={confirm} />
    </View>
  );
}

function LeaveList({ list }: { list: ListDetail }) {
  const { t } = useLanguage();
  const router = useRouter();
  const leaving = useLeaveList();
  function confirm() {
    Alert.alert(t("sharing.leaveTitle", { list: list.name }), t("sharing.leaveDetail"), [
      { text: t("list.cancel"), style: "cancel" },
      {
        text: t("sharing.leave"),
        style: "destructive",
        onPress: () => leaving.mutate(list.id, { onSuccess: () => router.dismissTo("/") }),
      },
    ]);
  }
  return (
    <View className="gap-2">
      {leaving.isError ? (
        <Text variant="error">{problemMessage(t, leaving.error, "lists.saveFailure")}</Text>
      ) : null}
      <Button kind="danger" label={t("sharing.leave")} onPress={confirm} />
    </View>
  );
}
