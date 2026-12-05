import { useConnectedAssistants, useDisconnectAssistant, useIsOffline } from "@tastik/client";
import type { ConnectedAssistant } from "@tastik/contracts";
import { calendarDays } from "@tastik/i18n";
import { Alert, View } from "react-native";
import { useIntegrations } from "../../integrations/provider.ts";
import { Button, Row, Rows, Text, useLanguage } from "../../ui/index.ts";
import { problemMessage } from "../lists/problems.ts";

export function ConnectedAssistants() {
  const { t } = useLanguage();
  const offline = useIsOffline();
  const assistants = useConnectedAssistants();
  let content;
  if (assistants.isPending) {
    content = <Text variant="quiet">{t(offline ? "offline.notSaved" : "assistants.loading")}</Text>;
  } else if (assistants.data === undefined) {
    content = (
      <>
        <Text variant="error">{t("assistants.loadFailure")}</Text>
        <Button kind="secondary" label={t("app.retry")} onPress={() => void assistants.refetch()} />
      </>
    );
  } else if (assistants.data.length === 0) {
    content = <Text variant="quiet">{t("assistants.empty")}</Text>;
  } else {
    const connected = assistants.data;
    content = (
      <Rows>
        {connected.map((assistant, index) => (
          <AssistantRow
            key={assistant.id}
            assistant={assistant}
            last={index === connected.length - 1}
          />
        ))}
      </Rows>
    );
  }
  return (
    <View className="gap-2">
      <Text variant="heading">{t("assistants.title")}</Text>
      {content}
    </View>
  );
}

function AssistantRow({ assistant, last }: { assistant: ConnectedAssistant; last: boolean }) {
  const { t, locale } = useLanguage();
  const { analytics } = useIntegrations();
  const disconnection = useDisconnectAssistant();
  const name = assistant.clientName ?? t("assistants.unnamed");

  function confirm() {
    Alert.alert(t("assistants.disconnectTitle", { name }), t("assistants.disconnectDetail"), [
      { text: t("list.cancel"), style: "cancel" },
      {
        text: t("assistants.disconnect"),
        style: "destructive",
        onPress: () =>
          disconnection.mutate(assistant.id, {
            onSuccess: () => analytics.assistantDisconnected(),
          }),
      },
    ]);
  }

  return (
    <Row last={last}>
      <View className="flex-1 gap-0.5 py-2 pl-1">
        <Text>{name}</Text>
        <Text variant="quiet">{t(`assistants.scope.${assistant.scope}`)}</Text>
        <Text variant="quiet">
          {t("assistants.connectedOn", { date: calendarDays(locale)(assistant.connectedAt) })}
        </Text>
        {disconnection.isError ? (
          <Text variant="error">{problemMessage(t, disconnection.error, "lists.saveFailure")}</Text>
        ) : null}
      </View>
      <Button
        kind="secondary"
        label={t("assistants.disconnect")}
        accessibilityLabel={t("assistants.disconnectNamed", { name })}
        disabled={disconnection.isPending}
        onPress={confirm}
      />
    </Row>
  );
}
