import {
  MutationObserver,
  useMutation,
  type MutationScope,
  type QueryClient,
  type UseMutationOptions,
} from "@tanstack/react-query";

interface SaysItsLine {
  readonly scope: MutationScope | undefined;
}

type SaysWhatItRefreshes = { readonly onSuccess: unknown } | { readonly onSettled: unknown };

export type Change<Data, Variables, Context> = UseMutationOptions<Data, Error, Variables, Context> &
  SaysItsLine &
  SaysWhatItRefreshes;

export const inNoLine = { scope: undefined } as const;

export const refreshesNothing = { onSettled: undefined } as const;

export function changeOptions<Data, Variables = void, Context = unknown>(
  options: Change<Data, Variables, Context>,
) {
  return options;
}

export function useChange<Data, Variables, Context>(options: Change<Data, Variables, Context>) {
  return useMutation(options);
}

export function sendChange<Data, Variables, Context>(
  queryClient: QueryClient,
  change: Change<Data, Variables, Context>,
  variables: Variables,
) {
  return new MutationObserver(queryClient, change).mutate(variables);
}
