import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useIntegrations } from "../../integrations/provider.ts";

export const notificationPermissionKey = ["capshug-phone", "notification-permission"] as const;

export function remindsOnSchedule(schedules: readonly { kind: string }[] | undefined) {
  return schedules?.some(({ kind }) => kind !== "as_needed") ?? false;
}

export function useNotificationPermission() {
  const { notifications } = useIntegrations();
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
      await notifications.requestPermission();
      await queryClient.invalidateQueries({ queryKey: notificationPermissionKey });
    },
    openSettings: () => notifications.openSystemSettings(),
  };
}

export function useAskForReminders() {
  const { notifications, reporting } = useIntegrations();
  const queryClient = useQueryClient();
  return async (schedules: readonly { kind: string }[] | undefined) => {
    if (!remindsOnSchedule(schedules)) return;
    try {
      if ((await notifications.permission()) !== "undetermined") return;
      await notifications.requestPermission();
      await queryClient.invalidateQueries({ queryKey: notificationPermissionKey });
    } catch (error) {
      reporting.report(error, { where: "app", fatal: false });
    }
  };
}
