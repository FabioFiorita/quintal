import { endSession } from "@quintal/auth/client";
import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";
import { endsSession } from "../../errors.ts";
import { accountScope } from "./scope.ts";

export interface CapshugQueryClientOptions {
  readonly onError?: (error: unknown) => void;
}

export function createCapshugQueryClient({ onError }: CapshugQueryClientOptions = {}) {
  function failed(error: unknown) {
    if (endsSession(error)) endSession(queryClient, accountScope);
    onError?.(error);
  }
  const queryClient: QueryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
    queryCache: new QueryCache({ onError: failed }),
    mutationCache: new MutationCache({ onError: failed }),
  });
  return queryClient;
}
