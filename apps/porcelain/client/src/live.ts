import type { LiveEvent, TopicDetail } from "@porcelain/contracts";
import { focusManager, QueryClient, queryOptions, useQuery } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";
import type { PorcelainClient } from "./client.ts";
import { refusedWith, usePorcelainClient } from "./product.ts";
import { keys } from "./queries.ts";

const liveKey = ["live"] as const;

export type Connection = "connecting" | "live" | "lost";

function connectionStore() {
  let state: Connection = "connecting";
  const listeners = new Set<() => void>();
  return {
    get: () => state,
    set(next: Connection) {
      state = next;
      for (const listener of listeners) listener();
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}

const connection = connectionStore();

function topicMoved(queries: QueryClient, topicId: string, version: number) {
  const [, known] =
    queries.getQueriesData<TopicDetail>({ queryKey: [...keys.topic(topicId), "detail"] })[0] ?? [];
  if (known && known.topic.version >= version) return;
  void queries.invalidateQueries({ queryKey: keys.topic(topicId) });
}

function apply(queries: QueryClient, event: LiveEvent) {
  switch (event.type) {
    case "connected":
      connection.set("live");
      void queries.invalidateQueries({ queryKey: keys.projects });
      void queries.invalidateQueries({ queryKey: keys.topics });
      void queries.invalidateQueries({ queryKey: keys.conversations });
      for (const { topicId, version } of event.topics) topicMoved(queries, topicId, version);
      return;
    case "topic.updated":
      void queries.invalidateQueries({ queryKey: keys.topics });
      topicMoved(queries, event.topicId, event.version);
      return;
    case "project.updated":
      void queries.invalidateQueries({ queryKey: keys.projects });
      void queries.invalidateQueries({ queryKey: ["topic"] });
      return;
    case "conversation.updated":
      void queries.invalidateQueries({ queryKey: keys.conversation(event.projectId) });
  }
}

const liveQuery = (client: PorcelainClient, queries: QueryClient, openTopic?: string) =>
  queryOptions({
    queryKey: [...liveKey, openTopic],
    queryFn: async ({ signal }) => {
      try {
        await client.follow(signal, (event) => apply(queries, event), openTopic);
        throw new Error("The daemon closed the connection.");
      } catch (error) {
        if (!signal.aborted) connection.set("lost");
        throw error;
      }
    },
    retry: (_failures, error) => !refusedWith(error, "not_connected"),
    retryDelay: (failures) => Math.min(500 * 2 ** failures, 5000),
    refetchOnWindowFocus: false,
    staleTime: Infinity,
    gcTime: 0,
  });

export function useLiveUpdates(queries: QueryClient, openTopic?: string): Connection {
  useQuery(liveQuery(usePorcelainClient(), queries, openTopic));
  return useSyncExternalStore(connection.subscribe, () => connection.get());
}

export function createPorcelainQueries() {
  const queries: QueryClient = new QueryClient({
    defaultOptions: {
      queries: {
        networkMode: "always",
        refetchOnWindowFocus: false,
        retry: (failures, error) =>
          failures < 2 && !refusedWith(error, "not_connected", "not_found"),
        staleTime: 30_000,
      },
      mutations: { networkMode: "always" },
    },
  });
  queries.getQueryCache().subscribe((event) => {
    if (event.type !== "updated" || event.action.type !== "error") return;
    if (event.query.queryKey[0] === keys.machine[0]) return;
    if (refusedWith(event.action.error, "not_connected")) {
      void queries.invalidateQueries({ queryKey: keys.machine });
    }
  });
  focusManager.subscribe((focused) => {
    if (!focused) return;
    void queries.refetchQueries({ queryKey: liveKey }, { cancelRefetch: true });
    void queries.invalidateQueries({ queryKey: ["topic"] });
    void queries.invalidateQueries({ queryKey: ["can pull"] });
  });
  return queries;
}
