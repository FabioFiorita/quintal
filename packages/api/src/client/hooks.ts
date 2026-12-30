import { queryOptions, useQuery, type QueryKey } from "@tanstack/react-query";
import { useChange, type Change } from "./change.ts";

export interface QuerySettings {
  readonly staleTime?: number;
  readonly gcTime?: number;
  readonly retry?: false;
}

export function clientHooks<Client, Key extends QueryKey = QueryKey>(useClient: () => Client) {
  function query<const OwnKey extends Key, Data, Args extends readonly unknown[] = []>(
    key: OwnKey | ((...args: Args) => OwnKey),
    read: (client: Client, signal: AbortSignal, ...args: Args) => Promise<Data>,
    settings: QuerySettings = {},
  ) {
    const options = (client: Client, ...args: Args) =>
      queryOptions({
        ...settings,
        queryKey: typeof key === "function" ? key(...args) : key,
        queryFn: ({ signal }) => read(client, signal, ...args),
      });
    function useRead(...args: Args) {
      return useQuery(options(useClient(), ...args));
    }
    return [options, useRead] as const;
  }

  function change<Data, Variables, Context, Args extends readonly unknown[] = []>(
    options: (client: Client, ...args: Args) => Change<Data, Variables, Context>,
  ) {
    return function useProductChange(...args: Args) {
      return useChange(options(useClient(), ...args));
    };
  }

  return { query, change };
}
