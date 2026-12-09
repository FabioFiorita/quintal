import { deviceName } from "@quintal/auth/client";
import { Button } from "@quintal/ui/web";
import { useSignOutDevice, useSignOutOtherDevices, useSignedInDevices } from "@tastik/client";
import { useLanguage } from "../../language.tsx";
import { Confirm } from "../../ui/confirm.tsx";
import { MonitorSmartphoneIcon } from "../../ui/icons.ts";
import { SettingsBlock, SettingsRow, SettingsSection } from "../../ui/settings.tsx";

function sameDay(a: Date, b: Date) {
  return a.toDateString() === b.toDateString();
}

export function SignedInDevices() {
  const { t, locale } = useLanguage();
  const devices = useSignedInDevices();
  const signOutOne = useSignOutDevice();
  const signOutOthers = useSignOutOtherDevices();
  const nameOf = (userAgent: string) =>
    deviceName(userAgent, {
      browserOn: (browser, system) => t("devices.browserOn", { browser, system }),
      desktop: t("devices.desktop"),
      unknown: t("devices.unknown"),
    });
  const activeOn = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" });
  const lastActive = (at: string) =>
    sameDay(new Date(at), new Date())
      ? t("devices.activeToday")
      : t("devices.active", { date: activeOn.format(new Date(at)) });

  if (!devices.data) {
    if (!devices.isError) return null;
    return (
      <SettingsSection title={t("devices.title")}>
        <SettingsRow
          title={t("devices.loadFailed")}
          action={
            <Button variant="outline" onClick={() => void devices.refetch()}>
              {t("devices.tryAgain")}
            </Button>
          }
        />
      </SettingsSection>
    );
  }
  const others = devices.data.filter(({ thisDevice }) => !thisDevice);
  const failed = signOutOne.isError || signOutOthers.isError;
  return (
    <SettingsSection title={t("devices.title")}>
      {devices.data.map((device) => {
        const name = nameOf(device.userAgent);
        return (
          <SettingsRow
            key={device.id}
            icon={<MonitorSmartphoneIcon />}
            title={name}
            description={
              device.thisDevice ? t("devices.thisDevice") : lastActive(device.lastActiveAt)
            }
            action={
              device.thisDevice ? undefined : (
                <Confirm
                  trigger={t("devices.signOut")}
                  triggerLabel={t("devices.signOutNamed", { device: name })}
                  triggerVariant="outline"
                  title={t("devices.signOutOneConfirm", { device: name })}
                  description={t("devices.signOutOneDetail")}
                  confirm={t("devices.signOut")}
                  cancel={t("list.cancel")}
                  onConfirm={() => signOutOne.mutateAsync({ id: device.id }).catch(() => undefined)}
                />
              )
            }
          />
        );
      })}
      {others.length > 0 ? (
        <SettingsBlock>
          <Confirm
            trigger={t("devices.signOutOthers")}
            triggerVariant="outline"
            title={t("devices.signOutOthersConfirm")}
            description={t("devices.signOutOthersDetail")}
            confirm={t("devices.signOutOthers")}
            cancel={t("list.cancel")}
            onConfirm={() => signOutOthers.mutateAsync().catch(() => undefined)}
          />
        </SettingsBlock>
      ) : null}
      {failed ? (
        <p role="alert" className="px-4 py-3.5 text-sm text-destructive">
          {t("devices.signOutFailed")}
        </p>
      ) : null}
    </SettingsSection>
  );
}
