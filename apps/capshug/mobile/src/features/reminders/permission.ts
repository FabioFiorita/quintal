import type { AlertKind } from "@capshug/contracts";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { Notifications } from "../../integrations/notifications/notifications.ts";
import { useIntegrations } from "../../integrations/provider.ts";

export const notificationPermissionKey = ["capshug-phone", "notification-permission"] as const;
export const criticalAlertsKey = ["capshug-phone", "critical-alerts"] as const;

export interface SavedReminders {
  schedules: readonly { kind: string }[];
  alert?: AlertKind;
}

export function remindsOnSchedule(schedules: readonly { kind: string }[] | undefined) {
  return schedules?.some(({ kind }) => kind !== "as_needed") ?? false;
}

function usePermissionChanged() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: notificationPermissionKey }),
      queryClient.invalidateQueries({ queryKey: criticalAlertsKey }),
    ]);
}

export function useNotificationPermission() {
  const { notifications } = useIntegrations();
  const changed = usePermissionChanged();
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
      await notifications.requestPermission();
      await changed();
    },
    openSettings: () => notifications.openSystemSettings(),
  };
}

export function useCriticalAlerts() {
  const { notifications } = useIntegrations();
  const changed = usePermissionChanged();
  const critical = useQuery({
    queryKey: criticalAlertsKey,
    queryFn: () => notifications.criticalAlerts(),
    networkMode: "always",
    staleTime: 0,
    refetchOnWindowFocus: "always",
  });
  return {
    status: critical.data,
    ask: async () => {
      await notifications.requestCriticalAlerts();
      await changed();
    },
    openSettings: () => notifications.openSystemSettings(),
  };
}

async function askOnce(notifications: Notifications, scheduled: readonly SavedReminders[]) {
  const critical = scheduled.some(({ alert }) => alert === "critical");
  if (critical && (await notifications.criticalAlerts()) === "not_asked") {
    await notifications.requestCriticalAlerts();
    return true;
  }
  if ((await notifications.permission()) !== "undetermined") return false;
  await notifications.requestPermission();
  return true;
}

export function useAskForReminders() {
  const { notifications, reporting } = useIntegrations();
  const changed = usePermissionChanged();
  return async (medicines: readonly SavedReminders[]) => {
    const scheduled = medicines.filter(({ schedules }) => remindsOnSchedule(schedules));
    if (scheduled.length === 0) return;
    try {
      if (await askOnce(notifications, scheduled)) await changed();
    } catch (error) {
      reporting.report(error, { where: "app", fatal: false });
    }
  };
}
