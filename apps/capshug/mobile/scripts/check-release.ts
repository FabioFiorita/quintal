import { checkPhoneRelease } from "../../../../tooling/checks/phone-release.ts";

checkPhoneRelease({
  mobile: new URL("../", import.meta.url),
  env: {
    EXPO_PUBLIC_POSTHOG_KEY: "phc_bundle_contract_test",
    EXPO_PUBLIC_CAPSHUG_SERVER: "https://capshug.invalid",
  },
  includes: [
    "mobile/src/integrations/analytics/posthog.ts",
    "mobile/src/integrations/error-reporting/posthog.ts",
    "node_modules/posthog-react-native/dist/posthog-rn.js",
    "client/src/features/account/adapters/http.ts",
    "auth/src/client/adapters/http.ts",
  ],
  excludes: [
    "mobile/src/development.ts",
    "mobile/src/integrations/analytics/local.ts",
    "mobile/src/integrations/error-reporting/local.ts",
    "client/src/features/account/adapters/local.ts",
    "auth/src/client/adapters/local.ts",
  ],
});
console.log(
  "Verified the Android release bundle includes PostHog and the server client and excludes the local adapters.",
);
