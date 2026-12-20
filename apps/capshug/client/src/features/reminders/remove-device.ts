import type { Devices } from "@capshug/contracts";
import { changeCachedQuery, restoreCachedQuery } from "@quintal/api/client";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
import { deviceChange, devicesKey, refreshDevices } from "./keys.ts";

export function removeDeviceMutationOptions(client: CapshugClient) {
  return mutationOptions({
    ...deviceChange,
    mutationKey: [...deviceChange.mutationKey, "remove"],
    mutationFn: (deviceId: string) => client.removeDevice(deviceId),
    onMutate: (deviceId, { client: queryClient }) =>
      changeCachedQuery<Devices>(queryClient, devicesKey, (devices) =>
        devices.filter(({ id }) => id !== deviceId),
      ),
    onError: (_error, _deviceId, before, { client: queryClient }) =>
      restoreCachedQuery(queryClient, devicesKey, before),
    onSettled: async (_nothing, _error, _deviceId, _before, { client: queryClient }) =>
      refreshDevices(queryClient),
  });
}

export function useRemoveDevice() {
  return useMutation(removeDeviceMutationOptions(useCapshugClient()));
}
