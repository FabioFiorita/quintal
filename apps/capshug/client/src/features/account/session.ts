import { sessionQueryOptions as accountSessionQueryOptions } from "@quintal/auth/client";
import { useQuery } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
import { accountScope } from "./scope.ts";

export function sessionQueryOptions(client: CapshugClient) {
  return accountSessionQueryOptions(client, accountScope);
}

export function useSession() {
  return useQuery(sessionQueryOptions(useCapshugClient()));
}
