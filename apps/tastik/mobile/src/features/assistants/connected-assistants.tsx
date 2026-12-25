import { dayMonthAndYear } from "@quintal/i18n/days";
import {
  useConnectedAssistants,
  useDisconnectAssistant,
  useIsOffline,
  useTastikClient,
} from "@tastik/client";
import type { ConnectedAssistant } from "@tastik/contracts";
import { siteOrigin, sitePath } from "@tastik/i18n/site";
import { useState } from "react";
import { Alert, Linking, View } from "react-native";
import { useIntegrations } from "../../integrations/provider.ts";
import {
  Button,
  copyText,
  FormScreen,
  Icon,
  LinkRow,
  Row,
  Rows,
  Text,
  useLanguage,
} from "../../ui/index.ts";
import { problemMessage } from "../lists/problems.ts";

export function AssistantsScreen() {
  return (
    <FormScreen>
      <ConnectedAssistants />
    </FormScreen>
  );
}

function ConnectedAssistants() {
  const { t, locale } = useLanguage();
  const offline = useIsOffline();
  const assistants = useConnectedAssistants();
  let content;
  if (assistants.isPending) {
    content = (
      <Row>
        <Note>{t(offline ? "offline.notSaved" : "assistants.loading")}</Note>
      </Row>
    );
  } else if (assistants.data === undefined) {
    content = (
      <Row>
        <View className="flex-1 py-2">
          <Text variant="error">{t("assistants.loadFailure")}</Text>
        </View>
        <Button
          kind="secondary"
          size="compact"
          label={t("app.retry")}
          onPress={() => void assistants.refetch()}
        />
      </Row>
    );
  } else if (assistants.data.length === 0) {
    content = (
      <Row>
        <Note>{t("assistants.empty")}</Note>
      </Row>
    );
  } else {
    content = assistants.data.map((assistant) => (
      <AssistantRow key={assistant.id} assistant={assistant} />
    ));
  }
  return (
    <Rows>
      {content}
      <Row>
        <Note>{t("assistants.connectDetail")}</Note>
      </Row>
      <CopyAddressRow />
      <LinkRow
        label={t("assistants.howToConnect")}
        onPress={() =>
          void Linking.openURL(new URL(sitePath(locale, "assistants"), siteOrigin).href)
        }
      />
    </Rows>
  );
}

function CopyAddressRow() {
  const { t } = useLanguage();
  const address = useTastikClient().mcpUrl;
  const [copied, setCopied] = useState(false);
  const label = t(copied ? "assistants.copied" : "assistants.copyAddress");

  function copy() {
    copyText(address)
      .then(() => setCopied(true))
      .catch(() => undefined);
  }

  return (
    <Row label={label} onPress={copy}>
      <View className="flex-1 gap-0.5 py-2">
        <Text>{label}</Text>
        <Text variant="quiet" selectable>
          {address}
        </Text>
      </View>
      <View className="w-[18px]">
        {copied ? <Icon name="check" size={18} tone="brand" /> : null}
      </View>
    </Row>
  );
}

function Note({ children }: { children: string }) {
  return (
    <View className="flex-1 py-2">
      <Text variant="quiet">{children}</Text>
    </View>
  );
}

function AssistantRow({ assistant }: { assistant: ConnectedAssistant }) {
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
            onSuccess: () => analytics.record("assistant_disconnected", {}),
          }),
      },
    ]);
  }

  return (
    <Row>
      <View className="flex-1 gap-0.5 py-2">
        <Text>{name}</Text>
        <Text variant="quiet">{t(`assistants.scope.${assistant.scope}`)}</Text>
        <Text variant="quiet">
          {t("assistants.connectedOn", { date: dayMonthAndYear(locale, assistant.connectedAt) })}
        </Text>
        {disconnection.isError ? (
          <Text variant="error">{problemMessage(t, disconnection.error, "lists.saveFailure")}</Text>
        ) : null}
      </View>
      <Button
        kind="secondary"
        size="compact"
        label={t("assistants.disconnect")}
        accessibilityLabel={t("assistants.disconnectNamed", { name })}
        loading={disconnection.isPending}
        onPress={confirm}
      />
    </Row>
  );
}
