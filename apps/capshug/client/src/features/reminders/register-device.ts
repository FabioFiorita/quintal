import { changeOptions, refreshesNothing } from "@quintal/api/client";
import type { RegisterDevice } from "@capshug/contracts";
import type { CapshugClient } from "../../client.ts";
import { capshug } from "../../product.ts";
import { deviceChange } from "../../keys.ts";

export function registerDeviceMutationOptions(client: CapshugClient) {
  return changeOptions({
    ...refreshesNothing,
    ...deviceChange,
    networkMode: "always",
    mutationKey: [...deviceChange.mutationKey, "register"],
    mutationFn: (input: RegisterDevice) => client.registerDevice(input),
  });
}

export const useRegisterDevice = capshug.change(registerDeviceMutationOptions);
