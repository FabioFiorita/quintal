import { createErrorReporting } from "@quintal/integrations/error-reporting";
import { afterEach, describe, expect, test, vi } from "vitest";
import { testAnalytics } from "./analytics/testing.ts";
import { postHogInTheBackground } from "./posthog.ts";

type PostHogModule = Awaited<Parameters<typeof postHogInTheBackground>[0]>;

const app = { name: "web", version: "5.0.0" } as const;

function recordingPostHog() {
  const sent: unknown[] = [];
  const postHog: PostHogModule = {
    createPostHogAnalytics: (createAnalytics) => createAnalytics((entry) => sent.push(entry)),
    createPostHogErrorReporting: (_key, contextSchema) =>
      createErrorReporting(contextSchema, (report) => sent.push(report)),
  };
  return { postHog, sent };
}

afterEach(() => vi.restoreAllMocks());

describe("PostHog loading in the background", () => {
  testAnalytics(() => {
    const { postHog, sent } = recordingPostHog();
    return {
      analytics: postHogInTheBackground(Promise.resolve(postHog), "phc_test", app).analytics,
      read: () => sent,
    };
  });

  test("sends what happened before PostHog loaded, in order", async () => {
    const { postHog, sent } = recordingPostHog();
    const loading = Promise.withResolvers<PostHogModule>();
    const { analytics, reporting } = postHogInTheBackground(loading.promise, "phc_test", app);
    const error = new Error("The list didn't open.");

    analytics.screenViewed({ screen: "lists", locale: "en" });
    reporting.report(error, { where: "window", screen: "lists" });
    analytics.invitationSent();
    expect(sent).toEqual([]);
    loading.resolve(postHog);

    await expect
      .poll(() => sent)
      .toEqual([
        { event: "screen_viewed", properties: { screen: "lists", locale: "en" } },
        { error, where: "window", screen: "lists" },
        { event: "invitation_sent", properties: {} },
      ]);
  });

  test("a blocked PostHog is logged once and the app carries on", async () => {
    const logged = vi.spyOn(console, "error").mockReturnValue();
    const blocked = new TypeError("Failed to fetch dynamically imported module");
    const { analytics, reporting } = postHogInTheBackground(
      Promise.reject(blocked),
      "phc_test",
      app,
    );

    analytics.screenViewed({ screen: "lists", locale: "en" });
    reporting.report(new Error("The list didn't open."), { where: "window", screen: "lists" });
    analytics.invitationSent();

    await expect.poll(() => logged.mock.calls).toEqual([[blocked]]);
  });
});
