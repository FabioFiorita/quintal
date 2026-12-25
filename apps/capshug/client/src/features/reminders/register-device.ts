import type { RegisterDevice } from "@capshug/contracts";
import { mutationOptions } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { capshug } from "../../product.ts";
import { deviceChange } from "./keys.ts";

export function registerDeviceMutationOptions(client: CapshugClient) {
  return mutationOptions({
    ...deviceChange,
    networkMode: "always",
    mutationKey: [...deviceChange.mutationKey, "register"],
    mutationFn: (input: RegisterDevice) => client.registerDevice(input),
  });
}

export const useRegisterDevice = capshug.change(registerDeviceMutationOptions);
