import { requiresSubscription } from "@quintal/subscriptions/client";
import {
  v4ActiveListsQueryOptions,
  listsQueryOptions,
  onMutationFailure,
  opensOnPaywall,
  receivedInvitationsQueryOptions,
  useRefreshSubscription,
  useTastikClient,
} from "@tastik/client";
import { useQueryClient } from "@tanstack/react-query";
import { usePathname, useRouter } from "expo-router";
import { useCacheFailures } from "../../ui/index.ts";

export function OpenPaywallOnRefusal() {
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const client = useTastikClient();
  const listsKey = listsQueryOptions(client).queryKey;
  const invitationsKey = receivedInvitationsQueryOptions(client).queryKey;
  const refresh = useRefreshSubscription();

  useCacheFailures(onMutationFailure, (error) => {
    if (!requiresSubscription(error) || pathname === "/subscribe" || refresh.isPending) return;
    refresh.mutate(undefined, {
      onSuccess: (subscription) => {
        const lists = queryClient.getQueryData(listsKey);
        const invitations = queryClient.getQueryData(invitationsKey);
        if (subscription.active) return;
        const v4ActiveLists = queryClient.getQueryData(v4ActiveListsQueryOptions(client).queryKey);
        if (
          lists &&
          invitations &&
          opensOnPaywall({ subscription, lists, invitations, v4ActiveLists })
        )
          return;
        router.navigate("/subscribe");
      },
    });
  });
  return null;
}
