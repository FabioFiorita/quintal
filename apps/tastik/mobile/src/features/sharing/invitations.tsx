import {
  TastikApiError,
  useAcceptInvitation,
  useDeclineInvitation,
  useReceivedInvitations,
  useSession,
} from "@tastik/client";
import type { ReceivedInvitation } from "@tastik/contracts";
import { useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { Button, Card, ListMark, Text, useLanguage } from "../../ui/index.ts";
import { changeProblem } from "../lists/problems.ts";
import { NameSheet } from "./display-name.tsx";

export function Invitations() {
  const { t } = useLanguage();
  const invitations = useReceivedInvitations();
  if (!invitations.data?.length) return null;
  return (
    <View className="gap-2">
      <Text variant="label">{t("sharing.invitations")}</Text>
      {invitations.data.map((invitation) => (
        <InvitationCard key={invitation.id} invitation={invitation} />
      ))}
    </View>
  );
}

function InvitationCard({ invitation }: { invitation: ReceivedInvitation }) {
  const { t } = useLanguage();
  const router = useRouter();
  const named = (useSession().data?.account.name ?? "") !== "";
  const acceptance = useAcceptInvitation();
  const refusal = useDeclineInvitation();
  const [askingName, setAskingName] = useState(false);
  const busy = acceptance.isPending || refusal.isPending;
  const failure =
    acceptance.error instanceof TastikApiError &&
    acceptance.error.body.error === "owner_subscription_required"
      ? t("sharing.acceptAfterRenewal")
      : changeProblem(t, acceptance.error ?? refusal.error);
  const list = invitation.list.name;
  const accept = () =>
    void acceptance.mutateAsync(invitation.id).then(
      ({ id }) => router.navigate(`/lists/${id}`),
      () => undefined,
    );

  return (
    <Card>
      <View className="gap-3">
        <View className="flex-row items-center gap-3">
          <ListMark icon={invitation.list.icon} color={invitation.list.color} />
          <View className="flex-1 gap-0.5">
            <Text variant="heading" lines={2}>
              {list}
            </Text>
            <Text variant="quiet">
              {t("sharing.from", { name: invitation.from.name || invitation.from.email })}
            </Text>
          </View>
        </View>
        {failure ? <Text variant="error">{failure}</Text> : null}
        <View className="flex-row gap-2">
          <View className="flex-1">
            <Button
              kind="secondary"
              label={t("sharing.decline")}
              accessibilityLabel={t("sharing.declineName", { list })}
              disabled={busy}
              loading={refusal.isPending}
              onPress={() => refusal.mutate(invitation.id)}
            />
          </View>
          <View className="flex-1">
            <Button
              label={t("sharing.accept")}
              accessibilityLabel={t("sharing.acceptName", { list })}
              disabled={busy}
              loading={acceptance.isPending}
              onPress={() => (named ? accept() : setAskingName(true))}
            />
          </View>
        </View>
      </View>
      <NameSheet
        open={askingName}
        onClose={() => setAskingName(false)}
        onSaved={() => {
          setAskingName(false);
          accept();
        }}
      />
    </Card>
  );
}
