import { openPaywallOnRefusal } from "@quintal/subscriptions/mobile";
import {
  createTastikQueryClient,
  listsQueryOptions,
  opensOnPaywall,
  receivedInvitationsQueryOptions,
  tastik,
  v4ActiveListsQueryOptions,
  type TastikClient,
} from "@tastik/client";

export function createAppQueryClient(client: TastikClient) {
  const queryClient = createTastikQueryClient(client, {
    onError: (error) =>
      void openPaywallOnRefusal({
        error,
        queryClient,
        refresh: tastik.refreshSubscriptionMutationOptions(client),
        opensOnPaywall: (subscription) => {
          const lists = queryClient.getQueryData(listsQueryOptions(client).queryKey);
          const invitations = queryClient.getQueryData(
            receivedInvitationsQueryOptions(client).queryKey,
          );
          const v4ActiveLists = queryClient.getQueryData(
            v4ActiveListsQueryOptions(client).queryKey,
          );
          return (
            lists !== undefined &&
            invitations !== undefined &&
            opensOnPaywall({ subscription, lists, invitations, v4ActiveLists })
          );
        },
      }),
  });
  return queryClient;
}
