import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";
import {
  anonymousAnalyticsMessage,
  anonymousAnalyticsProblems,
  repositoryPrivacyProblems,
} from "./privacy-guards.ts";

const root = fileURLToPath(new URL("../../", import.meta.url));

const problems = (source: string) =>
  anonymousAnalyticsProblems("apps/tastik/mobile/src/integrations/analytics.ts", source).map(
    (problem) => problem.replace(` ${anonymousAnalyticsMessage}`, ""),
  );

test("refuses linking PostHog to the account through RevenueCat or identify", () => {
  expect(
    problems(`Purchases.setAttributes({ $posthogUserId: id });
posthog.identify(userId);
sdk?.identify(account.id, { email });`),
  ).toEqual([
    "apps/tastik/mobile/src/integrations/analytics.ts:1 sets $posthogUserId.",
    "apps/tastik/mobile/src/integrations/analytics.ts:2 calls .identify(.",
    "apps/tastik/mobile/src/integrations/analytics.ts:3 calls .identify(.",
  ]);
});

test("refuses tying a server's error report to an account through distinctId", () => {
  expect(
    problems(`sdk.captureExceptionImmediate(error, { distinctId: accountId, properties });
sdk.captureExceptionImmediate(error, { properties: { where, task } });`),
  ).toEqual(["apps/tastik/mobile/src/integrations/analytics.ts:1 passes PostHog a distinctId."]);
});

test("refuses person profiles other than never, in either SDK's spelling", () => {
  expect(
    problems(`new PostHog().init(key, { person_profiles: "identified_only" });
new PostHog(key, { personProfiles: profiles });
new PostHog().init(key, { person_profiles: "never" });
new PostHog(key, { personProfiles: false });`),
  ).toEqual([
    'apps/tastik/mobile/src/integrations/analytics.ts:1 sets person profiles to something other than "never".',
    'apps/tastik/mobile/src/integrations/analytics.ts:2 sets person profiles to something other than "never".',
  ]);
});

test("the repository keeps PostHog anonymous", () => {
  expect(repositoryPrivacyProblems(root)).toEqual([]);
});
