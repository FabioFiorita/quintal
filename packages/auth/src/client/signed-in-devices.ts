import { queryOptions } from "@tanstack/react-query";
import { removesRows, inNoLine } from "@quintal/api/client";
import type { SignedInDevice, SignOutDevice } from "../contracts/schemas.ts";
import type { AccountClient } from "./account.ts";

function signedInDevicesKey<Prefix extends string>(prefix: Prefix) {
  return [prefix, "signed-in-devices"] as const;
}

export function signedInDevicesQueryOptions(
  account: Pick<AccountClient, "signedInDevices">,
  prefix: string,
) {
  return queryOptions({
    queryKey: signedInDevicesKey(prefix),
    queryFn: () => account.signedInDevices(),
  });
}

function endsDevices<Variables = void>(
  prefix: string,
  send: (variables: Variables) => Promise<void>,
  stays: (device: SignedInDevice, variables: Variables) => boolean,
) {
  return removesRows({
    key: signedInDevicesKey(prefix),
    change: { mutationKey: [prefix, "signed-in-devices-change"], ...inNoLine },
    send,
    stays,
  });
}

export function signOutDeviceMutationOptions(account: AccountClient, prefix: string) {
  return endsDevices(
    prefix,
    (input: SignOutDevice) => account.signOutDevice(input),
    (device, { id }) => device.id !== id,
  );
}

export function signOutOtherDevicesMutationOptions(account: AccountClient, prefix: string) {
  return endsDevices(
    prefix,
    () => account.signOutOtherDevices(),
    ({ thisDevice }) => thisDevice,
  );
}
