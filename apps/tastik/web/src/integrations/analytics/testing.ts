import { expect, test } from "vitest";
import type { Analytics } from "./events.ts";

interface Recorder {
  analytics: Analytics;
  read: () => readonly unknown[] | Promise<readonly unknown[]>;
}

export function testAnalytics(create: () => Recorder | Promise<Recorder>) {
  test("records each screen people open, with its language, and the kind of each new list", async () => {
    const { analytics, read } = await create();
    analytics.screenViewed({ screen: "lists", locale: "pt-BR" });
    analytics.screenViewed({ screen: "not_found", locale: "en" });
    analytics.listCreated("kanban");

    await expect.poll(read).toEqual([
      { event: "screen_viewed", properties: { screen: "lists", locale: "pt-BR" } },
      { event: "screen_viewed", properties: { screen: "not_found", locale: "en" } },
      { event: "list_created", properties: { kind: "kanban" } },
    ]);
  });
}
