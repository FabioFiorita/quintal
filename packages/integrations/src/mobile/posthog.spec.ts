import { recordPostHogBatches, stubReactNative } from "@quintal/mobile-testing/posthog";
import { afterAll, afterEach, describe, expect, test, vi } from "vitest";
import {
  createExampleAnalytics,
  exampleEventSchemas,
  testAnalytics,
  testErrorReporting,
} from "../testing/index.ts";

const hook = stubReactNative();
const phoneContexts = [
  { where: "screen", fatal: false },
  { where: "app", fatal: true },
] as const;
const project = { key: "phc_mobile_contract_test", host: "https://us.i.posthog.com" };

function phoneStorage() {
  const saved = new Map<string, string>();
  return {
    saved,
    storage: {
      getItem: async (key: string) => {
        await new Promise((resolve) => setTimeout(resolve, 10));
        return saved.get(key) ?? null;
      },
      setItem: async (key: string, value: string) => {
        saved.set(key, value);
      },
    },
  };
}

afterEach(() => vi.unstubAllGlobals());
afterAll(() => hook.deregister());

describe("PostHog error reporting", () => {
  testErrorReporting(async () => {
    vi.stubGlobal("__DEV__", true);
    const { batches } = recordPostHogBatches();
    const { createPostHogErrorReporting } = await import("./posthog.ts");
    return {
      reporting: createPostHogErrorReporting(project),
      read: () =>
        batches
          .filter(({ event }) => event === "$exception")
          .map(({ properties }) => {
            const [exception] = properties["$exception_list"] as { value: string }[];
            return {
              message: exception?.value,
              where: properties["where"],
              fatal: properties["fatal"],
            };
          }),
    };
  }, phoneContexts);
});

describe("PostHog analytics", () => {
  testAnalytics(async () => {
    vi.stubGlobal("__DEV__", true);
    const { batches, paths } = recordPostHogBatches();
    const { createPostHogAnalytics } = await import("./posthog.ts");
    return {
      analytics: createPostHogAnalytics(
        createExampleAnalytics,
        project,
        exampleEventSchemas,
        phoneStorage().storage,
      ).analytics,
      read: () => {
        expect(paths.every((path) => path === "/batch/")).toBe(true);
        return batches.map(({ event, properties }) => {
          const { $geoip_disable, $process_person_profile, ...declared } = properties;
          expect($geoip_disable).toBe(true);
          expect($process_person_profile).toBe(false);
          return { event, properties: declared };
        });
      },
    };
  });
});

test("PostHog analytics sends only the properties an event declares, even from a loose schema", async () => {
  vi.stubGlobal("__DEV__", true);
  const { batches } = recordPostHogBatches();
  const { createPostHogAnalytics } = await import("./posthog.ts");
  const { analytics } = createPostHogAnalytics(
    createExampleAnalytics,
    project,
    {
      screen_viewed: exampleEventSchemas.screen_viewed.loose(),
      signed_in: exampleEventSchemas.signed_in.loose(),
    },
    phoneStorage().storage,
  );
  analytics.screenViewed("home");
  analytics.signedIn();
  const sent = { $geoip_disable: true, $process_person_profile: false };
  await expect
    .poll(() => batches.map(({ event, properties }) => ({ event, properties })))
    .toEqual([
      { event: "screen_viewed", properties: { screen: "home", ...sent } },
      { event: "signed_in", properties: sent },
    ]);
});

test("PostHog analytics keeps one anonymous ID per phone across app launches, with no person profile", async () => {
  vi.stubGlobal("__DEV__", true);
  const { batches, paths } = recordPostHogBatches();
  const { createPostHogAnalytics } = await import("./posthog.ts");
  const phone = phoneStorage();
  const launch = (storage: typeof phone.storage) =>
    createPostHogAnalytics(createExampleAnalytics, project, exampleEventSchemas, storage).analytics;

  launch(phone.storage).screenViewed("home");
  await expect.poll(() => batches.length).toBe(1);
  await expect.poll(() => phone.saved.size).toBeGreaterThan(0);
  launch(phone.storage).signedIn();
  await expect.poll(() => batches.length).toBe(2);
  launch(phoneStorage().storage).signedIn();
  await expect.poll(() => batches.length).toBe(3);

  const [today, tomorrow, otherPhone] = batches.map(({ distinct_id }) => distinct_id);
  expect(today).toMatch(/^[0-9a-f-]{36}$/);
  expect(tomorrow).toBe(today);
  expect(otherPhone).not.toBe(today);
  expect(paths.every((path) => path === "/batch/")).toBe(true);
  const sent = { $geoip_disable: true, $process_person_profile: false };
  expect(batches.map((batch) => Object.keys(batch).toSorted())).toEqual(
    Array.from({ length: 3 }, () => ["distinct_id", "event", "properties", "timestamp", "uuid"]),
  );
  expect(batches.map(({ event, properties }) => ({ event, properties }))).toEqual([
    { event: "screen_viewed", properties: { screen: "home", ...sent } },
    { event: "signed_in", properties: sent },
    { event: "signed_in", properties: sent },
  ]);
});

test("PostHog analytics hands out the phone's anonymous ID that its events carry, the same on every launch", async () => {
  vi.stubGlobal("__DEV__", true);
  const { batches } = recordPostHogBatches();
  const { createPostHogAnalytics } = await import("./posthog.ts");
  const phone = phoneStorage();
  const launch = () =>
    createPostHogAnalytics(createExampleAnalytics, project, exampleEventSchemas, phone.storage);

  const first = launch();
  first.analytics.screenViewed("home");
  await expect.poll(() => batches.length).toBe(1);
  await expect.poll(() => phone.saved.size).toBeGreaterThan(0);
  const anonymousId = await launch().anonymousId();

  expect(anonymousId).toMatch(/^[0-9a-f-]{36}$/);
  expect(anonymousId).toBe(batches[0]?.distinct_id);
  expect(await first.anonymousId()).toBe(anonymousId);
});

test("PostHog error reporting keeps nothing on the phone between launches", async () => {
  vi.stubGlobal("__DEV__", true);
  const { batches } = recordPostHogBatches();
  const { createPostHogErrorReporting } = await import("./posthog.ts");
  createPostHogErrorReporting(project).report(new Error("first launch"), {
    where: "app",
    fatal: false,
  });
  createPostHogErrorReporting(project).report(new Error("second launch"), {
    where: "app",
    fatal: false,
  });
  await expect.poll(() => batches.length).toBe(2);
  const [first, second] = batches.map(({ distinct_id }) => distinct_id);
  expect(second).not.toBe(first);
});
