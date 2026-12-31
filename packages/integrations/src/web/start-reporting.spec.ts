import { afterEach, expect, test, vi } from "vitest";
import { z } from "zod";
import { createAnalytics } from "../analytics/events.ts";
import { startPageReporting } from "./start-reporting.ts";

type Load = NonNullable<Parameters<typeof startPageReporting>[1]>;

const options = {
  eventSchemas: { note_added: z.object({ kind: z.enum(["short", "long"]) }) },
  screens: ["notes"],
  key: "phc_test",
  app: { name: "web", version: "5.0.0" },
} as const;

afterEach(() => vi.restoreAllMocks());

test("sends what was recorded while PostHog was still loading", async () => {
  const sent: unknown[] = [];
  const load: Load = async () => ({
    createPostHogAnalytics: (schemas) => createAnalytics(schemas, (entry) => sent.push(entry)),
    createPostHogErrorReporting: () => ({ report: () => {} }),
  });
  const { analytics } = startPageReporting(options, load);

  analytics.record("note_added", { kind: "long" });
  expect(sent).toEqual([]);

  await expect.poll(() => sent).toEqual([{ event: "note_added", properties: { kind: "long" } }]);
});

test("a blocked PostHog is logged once and the app carries on", async () => {
  const logged = vi.spyOn(console, "error").mockReturnValue();
  const blocked = new TypeError("Failed to fetch dynamically imported module");
  const { analytics, reporting } = startPageReporting(options, () => Promise.reject(blocked));

  analytics.record("note_added", { kind: "short" });
  reporting.report(new Error("The note didn't open."), { where: "window", screen: "notes" });
  analytics.record("note_added", { kind: "long" });

  await expect.poll(() => logged.mock.calls).toEqual([[blocked]]);
});

test("a release without a PostHog key doesn't start", () => {
  expect(() => startPageReporting({ ...options, key: " " })).toThrow("Set VITE_POSTHOG_KEY");
});
