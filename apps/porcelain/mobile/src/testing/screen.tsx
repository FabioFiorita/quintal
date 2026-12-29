import { PorcelainClientProvider, type PorcelainClient } from "@porcelain/client";
import { createSampleClient, sampleTopicId } from "@porcelain/client/sample";
import { protocolVersion, type Comment, type LiveEvent } from "@porcelain/contracts";
import { translator } from "@porcelain/i18n";
import { routerNavigations, setRouterHistory } from "@quintal/mobile-testing/expo-router";
import { useScreenRoot } from "@quintal/mobile-testing/screen";
import { QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { LanguageProvider } from "../language.ts";
import { queries } from "../machine.ts";

const offline = () => new TypeError("The network connection was lost.");

function createTestClient() {
  const sample = createSampleClient(translator("en"), "http://localhost");
  const approvals: Comment[] = [];
  let lost = false;
  let drop = () => {};
  const client: PorcelainClient = {
    ...sample,
    topic: async (topicId) => {
      const detail = await sample.topic(topicId);
      return { ...detail, comments: [...detail.comments, ...approvals] };
    },
    approve: async (topicId, { headSha }) => {
      const at = new Date().toISOString();
      const approval: Comment = {
        id: "approval",
        topicId,
        target: { on: "topic" },
        headSha,
        approves: headSha,
        messages: [{ by: "person", body: "", writtenAt: at, sentAt: at, receivedAt: at }],
        done: false,
        createdAt: at,
      };
      approvals.push(approval);
      return approval;
    },
    follow: async (_signal, onEvent: (event: LiveEvent) => void) => {
      const dropped = new Promise<void>((_resolve, reject) => {
        drop = () => reject(offline());
      });
      onEvent({ type: "connected", protocolVersion, topics: [] });
      await dropped;
    },
  };
  const breakable = new Proxy(client, {
    get: (target, name: keyof PorcelainClient) =>
      lost ? () => Promise.reject(offline()) : target[name],
  });
  return {
    client: breakable,
    topic: () => client.topic(sampleTopicId),
    lose: () => {
      lost = true;
      drop();
    },
    findAgain: () => {
      lost = false;
    },
  };
}

export function useTestScreen() {
  const { render } = useScreenRoot();

  function show(screen: ReactNode, params: Record<string, string> = {}) {
    queries.clear();
    setRouterHistory({ params: { topicId: sampleTopicId, ...params } });
    const { client, ...test } = createTestClient();
    const draw = (shown: ReactNode) =>
      render(
        <LanguageProvider locale="en">
          <PorcelainClientProvider value={client}>
            <QueryClientProvider client={queries}>{shown}</QueryClientProvider>
          </PorcelainClientProvider>
        </LanguageProvider>,
      );
    draw(screen);
    return {
      ...test,
      open: (next: ReactNode) => {
        const place: unknown = routerNavigations().at(-1);
        setRouterHistory({ params: (place as { params: Record<string, string> }).params });
        draw(next);
      },
    };
  }

  return { show };
}
