import { changeOptions } from "./change.ts";
import {
  type MutationKey,
  type MutationScope,
  type QueryClient,
  type QueryKey,
} from "@tanstack/react-query";
import {
  changeCachedQuery,
  changesSending,
  refreshAfterLastChange,
  restoreCachedQuery,
  settleCachedQuery,
} from "./changes.ts";

export function removesRows<Row, Variables = void>({
  key,
  change,
  send,
  stays,
  reload = (queryClient) => queryClient.invalidateQueries({ queryKey: key }),
}: {
  readonly key: QueryKey;
  readonly change: {
    readonly mutationKey: MutationKey;
    readonly scope: MutationScope | undefined;
    readonly meta?: Record<string, unknown>;
  };
  readonly send: (variables: Variables) => Promise<void>;
  readonly stays: (row: Row, variables: Variables) => boolean;
  readonly reload?: (queryClient: QueryClient) => Promise<unknown>;
}) {
  return changeOptions({
    ...change,
    mutationFn: send,
    onMutate: (variables: Variables, { client }) =>
      changeCachedQuery<Row[]>(client, key, (rows) => rows.filter((row) => stays(row, variables))),
    onError: (_error, _variables: Variables, before, { client }) =>
      restoreCachedQuery(client, key, before),
    onSettled: (_nothing, _error, _variables: Variables, _before, { client }) => {
      void refreshAfterLastChange(client, change.mutationKey, () => reload(client));
    },
  });
}

export function savesPreferences<Preferences extends object, Changes extends Partial<Preferences>>(
  key: QueryKey,
  save: (changes: Changes) => Promise<Preferences>,
) {
  const mutationKey = [...key, "change"];
  const isLast = (queryClient: QueryClient) => changesSending(queryClient, mutationKey) <= 1;
  return changeOptions({
    mutationKey,
    scope: { id: mutationKey.join("-") },
    mutationFn: save,
    onMutate: (changes: Changes, { client }) =>
      changeCachedQuery<Preferences>(client, key, (shown) => ({ ...shown, ...changes })),
    onSuccess: (saved, _changes, before, { client }) => {
      if (isLast(client)) settleCachedQuery(client, key, before, saved);
    },
    onError: (_error, _changes, before, { client }) => restoreCachedQuery(client, key, before),
    onSettled: async (_saved, error, _changes, _before, { client }) => {
      if (error && isLast(client)) await client.invalidateQueries({ queryKey: key });
    },
  });
}
