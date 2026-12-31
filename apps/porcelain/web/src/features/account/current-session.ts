import { porcelain, type PorcelainClient } from "@porcelain/client";
import type { QueryClient } from "@tanstack/react-query";

export const currentSession = async ({
  client,
  queries,
}: {
  client: PorcelainClient;
  queries: QueryClient;
}) => queries.query({ ...porcelain.sessionQueryOptions(client), staleTime: "static" });
