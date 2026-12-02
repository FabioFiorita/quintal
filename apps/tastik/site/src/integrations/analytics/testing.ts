import { expect, test } from "vitest";
import type { Analytics } from "./events.ts";

interface Recorder {
  analytics: Analytics;
  read: () => readonly unknown[] | Promise<readonly unknown[]>;
}

export function testAnalytics(create: () => Recorder | Promise<Recorder>) {
  test("records page views and the kind of list people choose", async () => {
    const { analytics, read } = await create();
    analytics.pageViewed({ page: "privacy", locale: "pt-BR" });
    analytics.kindChosen("kanban");
    analytics.kindChosen("stepper");

    await expect.poll(read).toEqual([
      { event: "page_viewed", properties: { page: "privacy", locale: "pt-BR" } },
      { event: "list_kind_chosen", properties: { kind: "kanban" } },
      { event: "list_kind_chosen", properties: { kind: "stepper" } },
    ]);
  });
}
