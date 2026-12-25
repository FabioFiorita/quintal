import { mutationOptions, queryOptions } from "@tanstack/react-query";
import { changeCachedQuery, refreshAfterLastChange, restoreCachedQuery } from "@quintal/api/client";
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

function devicesChangeOptions<Variables>(
  prefix: string,
  send: (variables: Variables) => Promise<void>,
  stays: (device: SignedInDevice, variables: Variables) => boolean,
) {
  const key = signedInDevicesKey(prefix);
  const mutationKey = [prefix, "signed-in-devices-change"] as const;
  return mutationOptions({
    mutationKey,
    mutationFn: send,
    onMutate: (variables: Variables, { client: queryClient }) =>
      changeCachedQuery<SignedInDevice[]>(queryClient, key, (devices) =>
        devices.filter((device) => stays(device, variables)),
      ),
    onError: (_error, _variables: Variables, before, { client: queryClient }) =>
      restoreCachedQuery(queryClient, key, before),
    onSettled: (_nothing, _error, _variables: Variables, _before, { client: queryClient }) => {
      void refreshAfterLastChange(queryClient, mutationKey, () =>
        queryClient.invalidateQueries({ queryKey: key }),
      );
    },
  });
}

export function signOutDeviceMutationOptions(account: AccountClient, prefix: string) {
  return devicesChangeOptions(
    prefix,
    (input: SignOutDevice) => account.signOutDevice(input),
    (device, { id }) => device.id !== id,
  );
}

export function signOutOtherDevicesMutationOptions(account: AccountClient, prefix: string) {
  return devicesChangeOptions<void>(
    prefix,
    () => account.signOutOtherDevices(),
    ({ thisDevice }) => thisDevice,
  );
}
