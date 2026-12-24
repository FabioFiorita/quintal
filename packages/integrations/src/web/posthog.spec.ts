import { afterEach, describe, expect, test } from "vitest";
import { commands } from "vitest/browser";
import { z } from "zod";
import {
  createExampleAnalytics,
  exampleEventSchemas,
  testAnalytics,
  testErrorReporting,
} from "../testing/index.ts";
import { createPostHogAnalytics, createPostHogErrorReporting } from "./posthog.ts";

const sdkProperties = ["distinct_id", "token", "$process_person_profile", "$geoip_disable"];
const contextSchema = z.object({
  where: z.enum(["page", "promise"]),
  page: z.enum(["home", "support"]),
});
const errorProperties = [
  ...sdkProperties,
  "$exception_list",
  "$exception_level",
  "$browser",
  "$browser_version",
  "$os",
  "$os_version",
  "where",
  "page",
];

const testerUrl = window.location.href;
const options = () => ({
  host: new URL("/__posthog", window.location.href).href,
  allowHeadless: true,
});
const analyticsFor = (extra = {}) =>
  createPostHogAnalytics(createExampleAnalytics, "phc_contract_test", exampleEventSchemas, {
    ...options(),
    ...extra,
  });

afterEach(() => {
  window.history.replaceState(null, "", testerUrl);
  localStorage.clear();
});

describe("PostHog analytics in the browser", () => {
  testAnalytics(async () => {
    await commands.recordPostHog();
    const analytics = analyticsFor();
    const read = async () =>
      (await commands.readPostHog()).map(({ event, properties }) => ({
        event,
        properties: Object.fromEntries(
          Object.entries(properties).filter(([name]) => !sdkProperties.includes(name)),
        ),
      }));
    return { analytics, read };
  });
});

describe("PostHog error reporting in the browser", () => {
  testErrorReporting(
    async () => {
      await commands.recordPostHog();
      const reporting = createPostHogErrorReporting("phc_contract_test", contextSchema, options());
      const read = async () =>
        (await commands.readPostHog())
          .filter(({ event }) => event === "$exception")
          .map(({ properties }) => {
            const [exception] = properties["$exception_list"] as { type: string; value?: string }[];
            return {
              type: exception?.type,
              message: exception?.value,
              where: properties["where"],
              page: properties["page"],
            };
          });
      return { reporting, read };
    },
    [
      { where: "page", page: "home" },
      { where: "promise", page: "support" },
    ],
    "posthog",
  );
});

test("each PostHog integration on one page sends only its own allowed properties and no URL", async () => {
  const visited = new URL(testerUrl);
  visited.searchParams.set("utm_source", "newsletter");
  visited.searchParams.set("gclid", "planted-click-id");
  window.history.replaceState(null, "", visited);
  await commands.recordPostHog();
  const analytics = analyticsFor();
  const reporting = createPostHogErrorReporting("phc_contract_test", contextSchema, options());

  analytics.screenViewed("home");
  reporting.report(new Error(`The page didn't load at ${window.location.href}`), {
    where: "page",
    page: "home",
  });
  analytics.signedIn();

  await expect
    .poll(async () => (await commands.readPostHog()).map(({ event }) => event))
    .toEqual(["screen_viewed", "$exception", "signed_in"]);
  for (const capture of await commands.readPostHog()) {
    const { event, properties } = capture;
    expect(properties["$geoip_disable"]).toBe(true);
    const allowed = event === "$exception" ? errorProperties : [...sdkProperties, "screen"];
    expect(Object.keys(properties).filter((name) => !allowed.includes(name))).toEqual([]);
    const payload = JSON.stringify(capture);
    expect(payload).not.toContain(visited.search);
    expect(payload).not.toContain("planted-click-id");
    expect(payload).not.toContain("utm_source");
  }
});

test("a site keeps nothing in the browser, so each visit is a new anonymous visitor", async () => {
  await commands.recordPostHog();
  analyticsFor().screenViewed("home");
  analyticsFor().screenViewed("settings");
  await expect.poll(async () => (await commands.readPostHog()).length).toBe(2);
  const [first, second] = await commands.readPostHog();
  expect(first?.properties["distinct_id"]).toBeTypeOf("string");
  expect(second?.properties["distinct_id"]).not.toBe(first?.properties["distinct_id"]);
  expect(Object.keys(localStorage).filter((name) => name.startsWith("ph_"))).toEqual([]);
  expect(document.cookie).not.toContain("ph_");
});

test("the web app keeps one anonymous ID across visits, with no cookie and no person profile", async () => {
  await commands.recordPostHog();
  const visit = () => analyticsFor({ keepVisitor: true });

  visit().screenViewed("home");
  visit().screenViewed("settings");
  await expect.poll(async () => (await commands.readPostHog()).length).toBe(2);
  const [first, second] = await commands.readPostHog();
  localStorage.clear();
  visit().screenViewed("home");
  await expect.poll(async () => (await commands.readPostHog()).length).toBe(3);
  const cleared = (await commands.readPostHog())[2];

  expect(first?.properties["distinct_id"]).toBeTypeOf("string");
  expect(second?.properties["distinct_id"]).toBe(first?.properties["distinct_id"]);
  expect(cleared?.properties["distinct_id"]).not.toBe(first?.properties["distinct_id"]);
  expect(first?.properties["$process_person_profile"]).toBe(false);
  expect(document.cookie).not.toContain("ph_");
});

test("each event and error of the web app says which app sent it and its version", async () => {
  await commands.recordPostHog();
  const app = { name: "desktop", version: "5.0.0-beta.5" } as const;
  analyticsFor({ app }).screenViewed("home");
  createPostHogErrorReporting("phc_contract_test", contextSchema, { ...options(), app }).report(
    new Error("The page didn't load"),
    { where: "page", page: "home" },
  );
  await expect.poll(async () => (await commands.readPostHog()).length).toBe(2);
  for (const { properties } of await commands.readPostHog())
    expect(properties).toMatchObject({ app: "desktop", $app_version: "5.0.0-beta.5" });
});

test("a browser that opened ?count=no isn't counted until it opens ?count=yes, and its errors still arrive", async () => {
  await commands.recordPostHog();
  const visit = (count?: string) => {
    const address = new URL(testerUrl);
    if (count) address.searchParams.set("count", count);
    window.history.replaceState(null, "", address);
    analyticsFor().screenViewed("home");
  };

  visit("no");
  visit();
  createPostHogErrorReporting("phc_contract_test", contextSchema, options()).report(
    new Error("The page didn't load"),
    { where: "page", page: "home" },
  );
  await expect
    .poll(async () => (await commands.readPostHog()).map(({ event }) => event))
    .toEqual(["$exception"]);

  visit("yes");
  await expect
    .poll(async () => (await commands.readPostHog()).map(({ event }) => event))
    .toEqual(["$exception", "screen_viewed"]);
});
