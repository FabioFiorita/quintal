import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";
import {
  anonymousAnalyticsMessage,
  anonymousAnalyticsProblems,
  privacyEntries,
  productUsage,
  repositoryPrivacyProblems,
  trackedFiles,
  undocumentedVendorProblems,
  vendorsUsed,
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

test("reads every privacy entry and nothing else from a translation file", () => {
  expect(
    privacyEntries(`export const en = {
  "nav.privacy": "Privacy by Stripe",
  "privacy.title": "Privacy",
  "privacy.services.1":
    "Cloudflare runs \\"the server\\".",
};`),
  ).toBe('Privacy\nCloudflare runs "the server".');
});

const usesPostHog = {
  dependencies: new Set(["posthog-react-native", "react"]),
  files: ["apps/notes/server/wrangler.jsonc"],
  code: "",
};

test("names a vendor the product sends data to that the privacy text leaves out", () => {
  expect(vendorsUsed(usesPostHog)).toEqual(["Cloudflare", "PostHog"]);
  expect(
    undocumentedVendorProblems("notes", usesPostHog, {
      en: "Cloudflare runs the server.",
      "pt-BR": "A Cloudflare roda o servidor. O PostHog guarda as estatísticas.",
    }),
  ).toEqual([expect.stringMatching(/^notes sends data to PostHog, but its en privacy text/)]);
  expect(
    undocumentedVendorProblems("notes", usesPostHog, {
      en: "Cloudflare runs the server. PostHog keeps the statistics.",
      "pt-BR": "A Cloudflare roda o servidor. O PostHog guarda as estatísticas.",
    }),
  ).toEqual([]);
});

test("finds each product's vendors from its code and the packages it uses", () => {
  const files = trackedFiles(root);
  expect(vendorsUsed(productUsage(root, "tastik", files))).toEqual([
    "Cloudflare",
    "Resend",
    "PostHog",
    "RevenueCat",
    "Stripe",
    "Google Gemini",
    "Apple",
  ]);
  expect(vendorsUsed(productUsage(root, "capshug", files))).toEqual([
    "Cloudflare",
    "Resend",
    "PostHog",
    "RevenueCat",
    "Google Gemini",
    "Apple",
    "Expo",
  ]);
});

test("the repository keeps PostHog anonymous and names every vendor in both languages", () => {
  expect(repositoryPrivacyProblems(root)).toEqual([]);
});
