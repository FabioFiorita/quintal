import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
import { deviceChange, refreshDevices } from "./keys.ts";

export function removeDeviceMutationOptions(client: CapshugClient) {
  return mutationOptions({
    ...deviceChange,
    mutationKey: [...deviceChange.mutationKey, "remove"],
    mutationFn: (deviceId: string) => client.removeDevice(deviceId),
    onSettled: async (_nothing, _error, _deviceId, _context, { client: queryClient }) =>
      refreshDevices(queryClient),
  });
}

export function useRemoveDevice() {
  return useMutation(removeDeviceMutationOptions(useCapshugClient()));
}
