import type { RegisterDevice } from "@capshug/contracts";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
import { deviceChange, refreshDevices } from "./keys.ts";

export function registerDeviceMutationOptions(client: CapshugClient) {
  return mutationOptions({
    ...deviceChange,
    networkMode: "always",
    mutationKey: [...deviceChange.mutationKey, "register"],
    mutationFn: (input: RegisterDevice) => client.registerDevice(input),
    onSettled: async (_device, _error, _input, _context, { client: queryClient }) =>
      refreshDevices(queryClient),
  });
}

export function useRegisterDevice() {
  return useMutation(registerDeviceMutationOptions(useCapshugClient()));
}
