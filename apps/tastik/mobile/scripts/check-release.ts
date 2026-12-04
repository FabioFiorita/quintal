import { checkPhoneRelease } from "../../../../tooling/checks/phone-release.ts";

checkPhoneRelease({
  mobile: new URL("../", import.meta.url),
  env: {
    EXPO_PUBLIC_POSTHOG_KEY: "phc_bundle_contract_test",
    EXPO_PUBLIC_TASTIK_SERVER: "https://tastik.invalid",
    EXPO_PUBLIC_REVENUECAT_KEY: "test_bundle_contract",
  },
  includes: [
    "integrations/src/mobile/posthog.ts",
    "node_modules/posthog-react-native/dist/posthog-rn.js",
    "integrations/src/mobile/error-reporting.ts",
    "integrations/src/error-reporting/reports.ts",
    "mobile/src/integrations/purchases/revenuecat.ts",
    "mobile/src/integrations/haptics/expo.ts",
    "client/src/features/lists/adapters/http.ts",
    "auth/src/client/adapters/http.ts",
  ],
  excludes: [
    "mobile/src/development.ts",
    "integrations/src/mobile/local.ts",
    "integrations/src/error-reporting/local.ts",
    "mobile/src/integrations/purchases/local.ts",
    "mobile/src/integrations/haptics/local.ts",
    "client/src/features/lists/adapters/local.ts",
    "auth/src/client/adapters/local.ts",
  ],
});
console.log(
  "Verified the Android release bundle includes PostHog, RevenueCat and the server client and excludes the local adapters.",
);
