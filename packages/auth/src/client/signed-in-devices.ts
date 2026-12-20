import { mutationOptions, queryOptions, useMutation, useQuery } from "@tanstack/react-query";
import { changeCachedQuery, refreshAfterLastChange, restoreCachedQuery } from "@quintal/api/client";
import type { SignedInDevice, SignOutDevice } from "../contracts/schemas.ts";
import type { AccountClient } from "./account.ts";
import type { AccountScope } from "./session.ts";

export function signedInDevicesKey<Prefix extends string>(prefix: Prefix) {
  return [prefix, "signed-in-devices"] as const;
}

export function signedInDevicesQueryOptions(
  account: Pick<AccountClient, "signedInDevices">,
  scope: AccountScope,
) {
  return queryOptions({
    queryKey: signedInDevicesKey(scope.prefix),
    queryFn: () => account.signedInDevices(),
  });
}

function devicesChangeOptions<Variables>(
  scope: AccountScope,
  send: (variables: Variables) => Promise<void>,
  stays: (device: SignedInDevice, variables: Variables) => boolean,
) {
  const key = signedInDevicesKey(scope.prefix);
  const mutationKey = [scope.prefix, "signed-in-devices-change"] as const;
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

export function signOutDeviceMutationOptions(account: AccountClient, scope: AccountScope) {
  return devicesChangeOptions(
    scope,
    (input: SignOutDevice) => account.signOutDevice(input),
    (device, { id }) => device.id !== id,
  );
}

export function signOutOtherDevicesMutationOptions(account: AccountClient, scope: AccountScope) {
  return devicesChangeOptions<void>(
    scope,
    () => account.signOutOtherDevices(),
    ({ thisDevice }) => thisDevice,
  );
}

export function signedInDevicesHooks(useAccount: () => AccountClient, scope: AccountScope) {
  return {
    useSignedInDevices: () => useQuery(signedInDevicesQueryOptions(useAccount(), scope)),
    useSignOutDevice: () => useMutation(signOutDeviceMutationOptions(useAccount(), scope)),
    useSignOutOtherDevices: () =>
      useMutation(signOutOtherDevicesMutationOptions(useAccount(), scope)),
  };
}
