import { useMutation, useQuery, useQueryClient, type UseQueryOptions } from "@tanstack/react-query";
import type { PurchasesUserId } from "../client/purchases-user.ts";
import type { Subscription } from "../contracts/schemas.ts";
import { checkOldPurchase, type OldPurchaseOnDevice } from "./old-purchase.ts";
import type { Purchases } from "./purchases/purchases.ts";

const oldPurchaseKey = ["quintal", "old-purchase"] as const;

export function useOldPurchase<Key extends readonly unknown[]>({
  account,
  user,
  known,
  returning,
  purchases,
  device,
  subscription,
}: {
  account: string | undefined;
  user: PurchasesUserId | undefined;
  known: boolean;
  returning: boolean;
  purchases: Purchases;
  device: OldPurchaseOnDevice;
  subscription: UseQueryOptions<Subscription, Error, Subscription, Key>;
}) {
  const queryClient = useQueryClient();
  const enabled = known && account !== undefined && user !== undefined;
  const check = useQuery({
    queryKey: [...oldPurchaseKey, account ?? null, returning],
    queryFn: () =>
      checkOldPurchase({
        account: account ?? "",
        returning,
        device,
        subscription: () => queryClient.fetchQuery({ ...subscription, staleTime: 0 }),
        sync: () => (user === undefined ? Promise.resolve() : purchases.sync(user)),
      }),
    enabled,
    networkMode: "always",
    staleTime: Infinity,
    retry: false,
  });
  const acknowledge = useMutation({
    networkMode: "always",
    mutationFn: () => (account === undefined ? Promise.resolve() : device.acknowledge(account)),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: oldPurchaseKey }),
  });
  return {
    checking: enabled && check.isPending,
    returning: check.data?.returning === true,
    carriedOver: check.data?.carriedOver === true,
    acknowledge: () => acknowledge.mutateAsync(),
  };
}
