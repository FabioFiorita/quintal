import { useComputers } from "@porcelain/client";
import { permissionWords, useNotificationPermission } from "@quintal/phone/notifications";
import { useRouter } from "expo-router";
import { LinkRow, Rows, useLanguage } from "../../ui/index.ts";
import { SettingsScreen } from "../account/screens.tsx";

export function SettingsHome() {
  const { t } = useLanguage();
  const router = useRouter();
  return (
    <SettingsScreen
      sections={<ReviewRows />}
      preferences={
        <LinkRow label={t("settings.look")} onPress={() => router.navigate("/account/look")} />
      }
    />
  );
}

function ReviewRows() {
  const { t } = useLanguage();
  const router = useRouter();
  const { status } = useNotificationPermission();
  const computers = useComputers().data?.length ?? 0;
  return (
    <Rows>
      <LinkRow
        label={t("account.computers")}
        value={computers > 0 ? String(computers) : undefined}
        onPress={() => router.navigate("/account/computers")}
      />
      <LinkRow
        label={t("notifications.title")}
        value={status && t(permissionWords[status])}
        onPress={() => router.navigate("/account/notifications")}
      />
      <LinkRow label={t("settings.old")} onPress={() => router.navigate("/account/merged")} />
      <LinkRow label={t("settings.agent")} onPress={() => router.navigate("/account/agent")} />
    </Rows>
  );
}
