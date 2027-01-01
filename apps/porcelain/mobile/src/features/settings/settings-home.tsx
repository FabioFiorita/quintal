import { useComputers } from "@porcelain/client";
import { permissionWords, useNotificationPermission } from "@quintal/phone/notifications";
import { useRouter } from "expo-router";
import { useIntegrations } from "../../integrations/provider.ts";
import { useSharesUsage } from "../../kept.ts";
import { LinkRow, Rows, useLanguage } from "../../ui/index.ts";
import { SettingsScreen } from "../account/screens.tsx";

export function SettingsHome() {
  const { t } = useLanguage();
  const router = useRouter();
  const { startingPoints } = useIntegrations();
  return (
    <SettingsScreen
      sections={<ReviewRows />}
      preferences={
        <LinkRow label={t("settings.look")} onPress={() => router.navigate("/account/look")} />
      }
      developer={startingPoints ? <startingPoints.Section /> : null}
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
      <LinkRow label={t("sidebar.projects")} onPress={() => router.navigate("/account/projects")} />
      <LinkRow label={t("settings.old")} onPress={() => router.navigate("/account/merged")} />
      <LinkRow
        label={t("settings.usage")}
        value={t(useSharesUsage() ? "settings.usage.on" : "settings.usage.off")}
        onPress={() => router.navigate("/account/usage")}
      />
      <LinkRow label={t("settings.agent")} onPress={() => router.navigate("/account/agent")} />
    </Rows>
  );
}
