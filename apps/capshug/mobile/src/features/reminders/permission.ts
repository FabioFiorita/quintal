import type { AlertKind } from "@capshug/contracts";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { AlarmClock } from "@quintal/apple";
import {
  askForNotifications,
  notificationPermissionKey,
  useNotificationPermission as usePhonePermission,
} from "@quintal/phone/notifications";
import { alarmAccessKey } from "../alarms/keep-current.ts";
import type { Notifications } from "../../integrations/notifications/notifications.ts";
import type { Analytics } from "../../integrations/analytics/events.ts";
import { useIntegrations } from "../../integrations/provider.ts";

const criticalAlertsKey = ["capshug-phone", "critical-alerts"] as const;

export interface SavedReminders {
  schedules: readonly { kind: string }[];
  alert?: AlertKind;
}

function remindsOnSchedule(schedules: readonly { kind: string }[] | undefined) {
  return schedules?.some(({ kind }) => kind !== "as_needed") ?? false;
}

function alarmAccessQuery(alarms: AlarmClock) {
  return {
    queryKey: alarmAccessKey,
    queryFn: () => alarms.access(),
    networkMode: "always",
    staleTime: 0,
  } as const;
}

function usePermissionChanged() {
  const queryClient = useQueryClient();
  const { alarms } = useIntegrations();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: notificationPermissionKey }),
      queryClient.invalidateQueries({ queryKey: criticalAlertsKey }),
      queryClient.query(alarmAccessQuery(alarms)),
    ]);
}

export function useNotificationPermission() {
  const { ask, status, openSettings } = usePhonePermission();
  const changed = usePermissionChanged();
  return {
    status,
    ask: async () => {
      await ask();
      await changed();
    },
    openSettings,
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

export function useAlarmAccess() {
  const { alarms, notifications } = useIntegrations();
  const changed = usePermissionChanged();
  const access = useQuery({ ...alarmAccessQuery(alarms), refetchOnWindowFocus: "always" });
  return {
    status: access.data,
    ask: async () => {
      await alarms.requestAccess();
      await changed();
    },
    openSettings: () => notifications.openSystemSettings(),
  };
}

async function askOnce(
  notifications: Notifications,
  alarms: AlarmClock,
  analytics: Analytics,
  scheduled: readonly SavedReminders[],
) {
  const alarm = scheduled.some(({ alert }) => alert === "alarm");
  if (alarm && (await alarms.access()) === "not_asked") {
    await alarms.requestAccess();
    if ((await notifications.permission()) === "undetermined") {
      await askForNotifications({ notifications, analytics });
    }
    return true;
  }
  const critical = scheduled.some(({ alert }) => alert === "critical");
  if (critical && (await notifications.criticalAlerts()) === "not_asked") {
    const before = await notifications.permission();
    await notifications.requestCriticalAlerts();
    const answer = await notifications.permission();
    if (before === "undetermined" && answer !== "undetermined") {
      analytics.record("notifications_answered", { allowed: answer === "granted" });
    }
    return true;
  }
  if ((await notifications.permission()) !== "undetermined") return false;
  await askForNotifications({ notifications, analytics });
  return true;
}

export function useAskForReminders() {
  const { notifications, alarms, analytics, reporting } = useIntegrations();
  const changed = usePermissionChanged();
  return async (medicines: readonly SavedReminders[]) => {
    const scheduled = medicines.filter(({ schedules }) => remindsOnSchedule(schedules));
    if (scheduled.length === 0) return;
    try {
      if (await askOnce(notifications, alarms, analytics, scheduled)) await changed();
    } catch (error) {
      reporting.report(error, { where: "app", fatal: false });
    }
  };
}
