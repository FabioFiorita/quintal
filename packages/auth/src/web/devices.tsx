import {
  Button,
  Confirm,
  FormProblem,
  SettingsBlock,
  SettingsRow,
  SettingsSection,
} from "@quintal/ui/web";
import { MonitorSmartphoneIcon } from "lucide-react";
import { deviceWords } from "../client/describe-device.ts";
import type { AccountResult } from "./account-app.ts";
import { useWebAccountLanguage } from "./account-language.ts";

export function SignedInDevices({
  devices,
  signOutOne,
  signOutOthers,
}: {
  devices: AccountResult<"useSignedInDevices">;
  signOutOne: AccountResult<"useSignOutDevice">;
  signOutOthers: AccountResult<"useSignOutOtherDevices">;
}) {
  const { t, locale } = useWebAccountLanguage();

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
        const { name, lastUsed } = deviceWords(t, locale, device, new Date());
        return (
          <SettingsRow
            key={device.id}
            icon={<MonitorSmartphoneIcon />}
            title={name}
            description={lastUsed}
            action={
              device.thisDevice ? undefined : (
                <Confirm
                  trigger={t("devices.signOut")}
                  triggerLabel={t("devices.signOutNamed", { device: name })}
                  triggerVariant="outline"
                  title={t("devices.signOutOneConfirm", { device: name })}
                  description={t("devices.signOutOneDetail")}
                  confirm={t("devices.signOut")}
                  cancel={t("app.cancel")}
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
            cancel={t("app.cancel")}
            onConfirm={() => signOutOthers.mutateAsync().catch(() => undefined)}
          />
        </SettingsBlock>
      ) : null}
      {failed ? <FormProblem message={t("devices.signOutFailed")} className="px-4 py-3.5" /> : null}
    </SettingsSection>
  );
}
