import { Button, FormScreen, Loading, Row, Rows, Text, useAskFirst } from "@quintal/ui/mobile";
import { View } from "react-native";
import { useState } from "react";
import type { SignedInDevice } from "../contracts/schemas.ts";
import { deviceWords } from "../client/describe-device.ts";
import type { SettingsApp } from "./settings-app.ts";
import { useAccountLanguage } from "./language.ts";

export function DevicesScreen({ app }: { app: SettingsApp }) {
  const { t } = useAccountLanguage();
  const askFirst = useAskFirst();
  const { list, signOutOthers, signOutOne } = app.devices;
  const devices = list.data;
  const others = devices?.filter(({ thisDevice }) => !thisDevice) ?? [];

  function confirmSignOutOthers() {
    askFirst(t("devices.signOutOthersConfirm"), t("devices.signOutOthersDetail"), {
      label: t("devices.signOutOthers"),
      danger: true,
      onPress: () => signOutOthers.mutate(undefined),
    });
  }

  if (!devices) {
    if (list.isError) {
      return (
        <FormScreen>
          <Text variant="error">{t("devices.loadFailed")}</Text>
          <Button
            kind="secondary"
            label={t("devices.tryAgain")}
            onPress={() => void list.refetch()}
          />
        </FormScreen>
      );
    }
    return <Loading label={t("devices.title")} />;
  }
  const failed = signOutOne.isError || signOutOthers.isError;
  return (
    <FormScreen>
      <Rows>
        {devices.map((device) => (
          <DeviceRow key={device.id} app={app} device={device} />
        ))}
      </Rows>
      {failed ? <Text variant="error">{t("devices.signOutFailed")}</Text> : null}
      {others.length > 0 ? (
        <Button
          kind="secondary"
          label={t("devices.signOutOthers")}
          onPress={confirmSignOutOthers}
          loading={signOutOthers.isPending}
        />
      ) : null}
    </FormScreen>
  );
}

function DeviceRow({ app, device }: { app: SettingsApp; device: SignedInDevice }) {
  const { t, locale } = useAccountLanguage();
  const askFirst = useAskFirst();
  const [openedAt] = useState(() => new Date());
  const { name, lastUsed } = deviceWords(t, locale, device, openedAt);
  const { signOutOne } = app.devices;

  function confirm() {
    askFirst(t("devices.signOutOneConfirm", { device: name }), t("devices.signOutOneDetail"), {
      label: t("devices.signOut"),
      danger: true,
      onPress: () => signOutOne.mutate({ id: device.id }),
    });
  }

  return (
    <Row>
      <View className="flex-1 gap-0.5 py-2">
        <Text>{name}</Text>
        <Text variant="quiet">{lastUsed}</Text>
      </View>
      {device.thisDevice ? null : (
        <Button
          kind="secondary"
          size="compact"
          label={t("devices.signOut")}
          accessibilityLabel={t("devices.signOutNamed", { device: name })}
          disabled={signOutOne.isPending}
          loading={signOutOne.isPending && signOutOne.variables?.id === device.id}
          onPress={confirm}
        />
      )}
    </Row>
  );
}
