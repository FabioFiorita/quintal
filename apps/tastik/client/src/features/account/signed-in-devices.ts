import { signedInDevicesHooks } from "@quintal/auth/client";
import { useTastikClient } from "../../provider.ts";
import { accountScope } from "./scope.ts";

export const { useSignedInDevices, useSignOutDevice, useSignOutOtherDevices } =
  signedInDevicesHooks(useTastikClient, accountScope);
