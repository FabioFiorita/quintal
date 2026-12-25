import { useAnsweringInvitation, useReceivedInvitations } from "@tastik/client";
import type { ReceivedInvitation } from "@tastik/contracts";
import { View } from "react-native";
import { Button, Card, ListMark, Text, useLanguage } from "../../ui/index.ts";
import { useOpenList } from "../lists/open-list.ts";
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
  const openList = useOpenList();
  const answer = useAnsweringInvitation(invitation, openList);
  const failure = answer.ownerHasNoPlan
    ? t("sharing.acceptAfterRenewal")
    : changeProblem(t, answer.error);
  const list = invitation.list.name;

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
              disabled={answer.busy}
              loading={answer.declining}
              onPress={answer.decline}
            />
          </View>
          <View className="flex-1">
            <Button
              label={t("sharing.accept")}
              accessibilityLabel={t("sharing.acceptName", { list })}
              disabled={answer.busy}
              loading={answer.accepting}
              onPress={answer.accept}
            />
          </View>
        </View>
      </View>
      <NameSheet open={answer.askingName} onClose={answer.leaveUnnamed} onSaved={answer.onNamed} />
    </Card>
  );
}
