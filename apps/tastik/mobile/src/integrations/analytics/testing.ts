import { expect, test } from "vitest";
import type { Analytics } from "./events.ts";

interface Recorder {
  analytics: Analytics;
  read: () => readonly unknown[] | Promise<readonly unknown[]>;
}

export function testAnalytics(create: () => Recorder | Promise<Recorder>) {
  test("records the screens people open, signing in and the kinds of list they create", async () => {
    const { analytics, read } = await create();
    analytics.screenViewed({ screen: "sign-in", locale: "pt-BR" });
    analytics.signedIn();
    analytics.screenViewed({ screen: "lists", locale: "pt-BR" });
    analytics.screenViewed({ screen: "list", locale: "en" });
    analytics.listCreated("kanban");
    analytics.subscribed("yearly");

    await expect.poll(read).toEqual([
      { event: "screen_viewed", properties: { screen: "sign-in", locale: "pt-BR" } },
      { event: "signed_in", properties: {} },
      { event: "screen_viewed", properties: { screen: "lists", locale: "pt-BR" } },
      { event: "screen_viewed", properties: { screen: "list", locale: "en" } },
      { event: "list_created", properties: { kind: "kanban" } },
      { event: "subscribed", properties: { period: "yearly" } },
    ]);
  });
}
