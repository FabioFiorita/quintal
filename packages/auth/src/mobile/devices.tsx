import { Button, FormScreen, Loading, Row, Rows, Text } from "@quintal/ui/mobile";
import { Alert, View } from "react-native";
import { useState } from "react";
import type { SignedInDevice } from "../contracts/schemas.ts";
import { deviceName } from "../client/describe-device.ts";
import { wordsFor } from "../client/screen-product.ts";
import type { SettingsApp } from "./settings-app.ts";
import type { AccountScreenKey } from "./wording.ts";

type Words = ReturnType<typeof wordsFor<AccountScreenKey>>;

export function DevicesScreen({ app }: { app: SettingsApp }) {
  const t = wordsFor(app.product);
  const { list, signOutOthers, signOutOne } = app.devices;
  const devices = list.data;
  const others = devices?.filter(({ thisDevice }) => !thisDevice) ?? [];

  function confirmSignOutOthers() {
    Alert.alert(t("devices.signOutOthersConfirm"), t("devices.signOutOthersDetail"), [
      { text: t("account.cancel"), style: "cancel" },
      {
        text: t("devices.signOutOthers"),
        style: "destructive",
        onPress: () => signOutOthers.mutate(undefined),
      },
    ]);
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

function nameOf(t: Words, userAgent: string) {
  return deviceName(userAgent, {
    browserOn: (browser, system) => t("devices.browserOn", { browser, system }),
    desktop: t("devices.desktop"),
    unknown: t("devices.unknown"),
  });
}

function lastActive(t: Words, locale: string, at: string, now: Date) {
  const day = (date: Date) => date.toLocaleDateString(locale);
  if (day(new Date(at)) === day(now)) return t("devices.activeToday");
  const date = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" }).format(
    new Date(at),
  );
  return t("devices.active", { date });
}

function DeviceRow({ app, device }: { app: SettingsApp; device: SignedInDevice }) {
  const t = wordsFor(app.product);
  const name = nameOf(t, device.userAgent);
  const [openedAt] = useState(() => new Date());
  const { signOutOne } = app.devices;

  function confirm() {
    Alert.alert(t("devices.signOutOneConfirm", { device: name }), t("devices.signOutOneDetail"), [
      { text: t("account.cancel"), style: "cancel" },
      {
        text: t("devices.signOut"),
        style: "destructive",
        onPress: () => signOutOne.mutate({ id: device.id }),
      },
    ]);
  }

  return (
    <Row>
      <View className="flex-1 gap-0.5 py-2">
        <Text>{name}</Text>
        <Text variant="quiet">
          {device.thisDevice
            ? t("devices.thisDevice")
            : lastActive(t, app.locale, device.lastActiveAt, openedAt)}
        </Text>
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
