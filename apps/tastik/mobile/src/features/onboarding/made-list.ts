import {
  madeStarterListQueryOptions,
  useSession,
  useSubscription,
  useTastikClient,
} from "@tastik/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useIntegrations } from "../../integrations/provider.ts";

const opened = new Set<string>();

export function useMadeStarterList() {
  const client = useTastikClient();
  const queryClient = useQueryClient();
  const { starterList } = useIntegrations();
  const accountId = useSession().data?.account.id;
  const subscription = useSubscription().data;
  const tries = accountId !== undefined && subscription?.active === true;
  const made = useQuery({
    ...madeStarterListQueryOptions(client, queryClient, starterList, accountId ?? ""),
    enabled: tries,
  });
  const list = made.data && !opened.has(made.data.id) ? made.data : undefined;
  return {
    making: made.isLoading,
    settled: subscription !== undefined && (!tries || made.isFetched),
    opens: list?.id,
    opened: (listId: string) => opened.add(listId),
    failed: made.isError,
    retry: () => void made.refetch(),
  };
}
