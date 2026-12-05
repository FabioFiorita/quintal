import type { QueryClient } from "@tanstack/react-query";

export const devicesKey = ["capshug", "devices"] as const;

export const deviceChange = {
  mutationKey: ["capshug", "device-change"],
  scope: { id: "capshug-device-change" },
} as const;

export function refreshDevices(queryClient: QueryClient) {
  return queryClient.invalidateQueries({ queryKey: devicesKey });
}
