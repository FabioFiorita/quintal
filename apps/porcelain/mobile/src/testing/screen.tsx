import { PorcelainClientProvider, type PorcelainClient } from "@porcelain/client";
import { AccountClientProvider } from "@porcelain/client/account";
import { createSampleClient, sampleTopicId } from "@porcelain/client/sample";
import {
  protocolVersion,
  type Claim,
  type Comment,
  type ListedTopic,
  type LiveEvent,
} from "@porcelain/contracts";
import { translator } from "@porcelain/i18n";
import { routerNavigations, setRouterHistory } from "@quintal/mobile-testing/expo-router";
import { useScreenRoot } from "@quintal/mobile-testing/screen";
import { QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { LanguageProvider, useChosenLocale } from "../language.ts";
import { account, queries } from "../machine.ts";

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
    topics: async () => {
      const { topic, claims } = await sample.topic(sampleTopicId);
      const count = (status: Claim["status"]) =>
        claims.filter((claim) => claim.status === status).length;
      const listed: ListedTopic = {
        ...topic,
        claims: {
          unchecked: count("unchecked"),
          proven: count("proven"),
          doubt: count("doubt"),
          stale: count("stale"),
        },
        answeredDoubts: 0,
        news: { answered: [], failed: [], asked: [] },
        merged: false,
        started: false,
      };
      const other = { ...listed, id: "other", slug: "tea-menu", title: "Print the menu" };
      return { topics: [other, listed] };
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

function ChosenLanguage({ children }: { children: ReactNode }) {
  return <LanguageProvider locale={useChosenLocale()}>{children}</LanguageProvider>;
}

export function useTestScreen() {
  const { render } = useScreenRoot();

  function show(screen: ReactNode, params: Record<string, string> = {}) {
    queries.clear();
    setRouterHistory({ params: { topicId: sampleTopicId, ...params } });
    const { client, ...test } = createTestClient();
    const draw = (shown: ReactNode) =>
      render(
        <ChosenLanguage>
          <AccountClientProvider value={account}>
            <PorcelainClientProvider value={client}>
              <QueryClientProvider client={queries}>{shown}</QueryClientProvider>
            </PorcelainClientProvider>
          </AccountClientProvider>
        </ChosenLanguage>,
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
