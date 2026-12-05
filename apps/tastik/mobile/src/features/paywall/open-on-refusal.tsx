import {
  listsQueryOptions,
  opensOnPaywall,
  useRefreshSubscription,
  useTastikClient,
} from "@tastik/client";
import { useQueryClient } from "@tanstack/react-query";
import { usePathname, useRouter } from "expo-router";
import { useCacheFailures } from "../../ui/index.ts";
import { refusedForSubscription } from "../lists/problems.ts";

export function OpenPaywallOnRefusal() {
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const listsKey = listsQueryOptions(useTastikClient()).queryKey;
  const refresh = useRefreshSubscription();

  useCacheFailures((error) => {
    if (!refusedForSubscription(error) || pathname === "/subscribe" || refresh.isPending) return;
    refresh.mutate(undefined, {
      onSuccess: (subscription) => {
        const lists = queryClient.getQueryData(listsKey);
        if (subscription.active || (lists && opensOnPaywall(subscription, lists))) return;
        router.push("/subscribe");
      },
    });
  });
  return null;
}
