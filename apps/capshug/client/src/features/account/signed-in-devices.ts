import { signedInDevicesHooks } from "@quintal/auth/client";
import { useCapshugClient } from "../../provider.ts";
import { accountScope } from "./scope.ts";

export const { useSignedInDevices, useSignOutDevice, useSignOutOtherDevices } =
  signedInDevicesHooks(useCapshugClient, accountScope);
