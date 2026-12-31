import { useAppLanguage } from "@quintal/i18n/language";
import type { PhoneNotifications } from "@quintal/integrations/notifications";
import type { NotificationWords } from "@quintal/integrations/wording";
import { ActionRow, InfoRow, LinkRow } from "@quintal/ui/mobile";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { AppEventSchemas, notificationEventSchemas } from "./app-events.ts";
import { integrationHooks, type AppIntegrations } from "./app-integrations.tsx";

interface NotificationIntegrations extends AppIntegrations<
  AppEventSchemas & typeof notificationEventSchemas
> {
  notifications: PhoneNotifications;
}

const { useIntegrations } = integrationHooks<NotificationIntegrations>();

export async function askForNotifications({
  notifications,
  analytics,
}: Pick<NotificationIntegrations, "notifications" | "analytics">) {
  const answer = await notifications.requestPermission();
  if (answer !== "undetermined") {
    analytics.record("notifications_answered", { allowed: answer === "granted" });
  }
}

export const notificationPermissionKey = ["phone", "notification-permission"] as const;

export function useNotificationPermission() {
  const { notifications, analytics } = useIntegrations();
  const queryClient = useQueryClient();
  const permission = useQuery({
    queryKey: notificationPermissionKey,
    queryFn: () => notifications.permission(),
    networkMode: "always",
    staleTime: 0,
    refetchOnWindowFocus: "always",
  });
  return {
    status: permission.data,
    ask: async () => {
      await askForNotifications({ notifications, analytics });
      await queryClient.invalidateQueries({ queryKey: notificationPermissionKey });
    },
    openSettings: () => notifications.openSystemSettings(),
  };
}

export const permissionWords = {
  granted: "notifications.on",
  denied: "notifications.off",
  undetermined: "notifications.notAsked",
} as const;

export function NotificationRows({
  status,
  ask,
  openSettings,
}: Pick<ReturnType<typeof useNotificationPermission>, "status" | "ask" | "openSettings">) {
  const { t } = useAppLanguage<NotificationWords>();
  if (status === undefined) return null;
  return (
    <>
      <InfoRow label={t("notifications.title")} value={t(permissionWords[status])} />
      {status === "undetermined" ? (
        <ActionRow label={t("notifications.turnOn")} onPress={() => void ask()} />
      ) : null}
      {status === "denied" ? (
        <LinkRow label={t("notifications.openSettings")} onPress={() => void openSettings()} />
      ) : null}
    </>
  );
}
