import type { QueryClient, QueryKey } from "@tanstack/react-query";
import { prefix } from "./product.ts";

export interface Refreshing {
  readonly client: QueryClient;
}

export const refresh =
  (...queryKeys: readonly QueryKey[]) =>
  async (_data: unknown, _error: unknown, _sent: unknown, _made: unknown, context: Refreshing) => {
    await Promise.all(
      queryKeys.map((queryKey) => context.client.invalidateQueries({ queryKey: [...queryKey] })),
    );
  };

export const inLine = (things: "files" | "decisions" | "comments" | "review", topicId: string) => ({
  scope: { id: [prefix, things, topicId].join("-") },
});
