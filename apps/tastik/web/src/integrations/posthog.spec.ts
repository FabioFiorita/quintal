import { createAnalytics } from "@quintal/integrations/analytics";
import { afterEach, expect, test, vi } from "vitest";
import { postHogInTheBackground } from "./posthog.ts";

type PostHogModule = Awaited<Parameters<typeof postHogInTheBackground>[0]>;

const app = { name: "web", version: "5.0.0" } as const;

afterEach(() => vi.restoreAllMocks());

test("sends what was recorded while PostHog was still loading", async () => {
  const sent: unknown[] = [];
  const postHog = {
    createPostHogAnalytics: (schemas) => createAnalytics(schemas, (entry) => sent.push(entry)),
    createPostHogErrorReporting: () => ({ report: () => {} }),
  } satisfies PostHogModule;
  const { analytics } = postHogInTheBackground(Promise.resolve(postHog), "phc_test", app);

  analytics.record("list_created", { kind: "kanban", created_via: "manual" });
  expect(sent).toEqual([]);

  await expect
    .poll(() => sent)
    .toEqual([{ event: "list_created", properties: { kind: "kanban", created_via: "manual" } }]);
});

test("a blocked PostHog is logged once and the app carries on", async () => {
  const logged = vi.spyOn(console, "error").mockReturnValue();
  const blocked = new TypeError("Failed to fetch dynamically imported module");
  const { analytics, reporting } = postHogInTheBackground(Promise.reject(blocked), "phc_test", app);

  analytics.record("screen_viewed", { screen: "lists", locale: "en" });
  reporting.report(new Error("The list didn't open."), { where: "window", screen: "lists" });
  analytics.record("invitation_sent", {});

  await expect.poll(() => logged.mock.calls).toEqual([[blocked]]);
});
