import {
  sessionKey as accountSessionKey,
  sessionQueryOptions as accountSessionQueryOptions,
} from "@quintal/auth/client";
import { useQuery } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { accountScope } from "./scope.ts";

export const sessionKey = accountSessionKey(accountScope.prefix);

export function sessionQueryOptions(client: TastikClient) {
  return accountSessionQueryOptions(client, accountScope);
}

export function useSession() {
  return useQuery(sessionQueryOptions(useTastikClient()));
}
