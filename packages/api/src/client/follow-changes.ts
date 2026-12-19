import {
  matchMutation,
  matchQuery,
  type MutationFilters,
  type QueryClient,
  type QueryKey,
} from "@tanstack/react-query";

export function followChanges(
  queryClient: QueryClient,
  {
    changes,
    sessionKey,
    ignoreSource,
  }: {
    changes: readonly MutationFilters[];
    sessionKey: QueryKey;
    ignoreSource?: object;
  },
  onChange: () => void,
) {
  const stopMutations = queryClient.getMutationCache().subscribe((event) => {
    if (event.type !== "updated") return;
    if (event.action.type !== "success" && event.action.type !== "error") return;
    if (ignoreSource && event.mutation.meta === ignoreSource) return;
    if (changes.some((change) => matchMutation(change, event.mutation))) onChange();
  });

  function accountId() {
    const session = queryClient.getQueryData<{ account: { id: string } } | null>(sessionKey);
    return session && session.account.id;
  }
  let previous = accountId();
  const stopSession = queryClient.getQueryCache().subscribe((event) => {
    if (event.type !== "updated" || event.action.type !== "success") return;
    if (!matchQuery({ queryKey: sessionKey, exact: true }, event.query)) return;
    const current = accountId();
    if (current === previous) return;
    previous = current;
    onChange();
  });

  return () => {
    stopMutations();
    stopSession();
  };
}
