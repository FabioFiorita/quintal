import { mutationOptions, queryOptions, useMutation, useQuery } from "@tanstack/react-query";
import type { SignOutDevice } from "../contracts/schemas.ts";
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

export function signOutDeviceMutationOptions(account: AccountClient, scope: AccountScope) {
  return mutationOptions({
    mutationFn: (input: SignOutDevice) => account.signOutDevice(input),
    onSettled: async (_nothing, _error, _input, _result, { client: queryClient }) => {
      await queryClient.invalidateQueries({ queryKey: signedInDevicesKey(scope.prefix) });
    },
  });
}

export function signOutOtherDevicesMutationOptions(account: AccountClient, scope: AccountScope) {
  return mutationOptions({
    mutationFn: () => account.signOutOtherDevices(),
    onSettled: async (_nothing, _error, _input, _result, { client: queryClient }) => {
      await queryClient.invalidateQueries({ queryKey: signedInDevicesKey(scope.prefix) });
    },
  });
}

export function signedInDevicesHooks(useAccount: () => AccountClient, scope: AccountScope) {
  return {
    useSignedInDevices: () => useQuery(signedInDevicesQueryOptions(useAccount(), scope)),
    useSignOutDevice: () => useMutation(signOutDeviceMutationOptions(useAccount(), scope)),
    useSignOutOtherDevices: () =>
      useMutation(signOutOtherDevicesMutationOptions(useAccount(), scope)),
  };
}
