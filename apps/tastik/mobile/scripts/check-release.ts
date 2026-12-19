import { checkPhoneRelease } from "../../../../tooling/checks/phone-release.ts";
import config from "../app.config.ts";

checkPhoneRelease({
  mobile: new URL("../", import.meta.url),
  config,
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
    "subscriptions/src/mobile/purchases/revenuecat.ts",
    "integrations/src/haptics/mobile.ts",
    "integrations/src/speech/mobile.ts",
    "integrations/src/review/mobile.ts",
    "client/src/features/lists/adapters/http.ts",
    "auth/src/client/adapters/http.ts",
    "import/src/device/mobile.ts",
    "apple/src/mobile/native.ts",
  ],
  excludes: [
    "mobile/src/development.ts",
    "mobile/src/development-tools.ts",
    "subscriptions/src/mobile/dev-tools.tsx",
    "integrations/src/mobile/local.ts",
    "integrations/src/error-reporting/local.ts",
    "subscriptions/src/mobile/purchases/local.tsx",
    "mobile/src/integrations/purchases/local.ts",
    "integrations/src/haptics/local.ts",
    "integrations/src/speech/local.ts",
    "integrations/src/review/local.ts",
    "client/src/features/lists/adapters/local.ts",
    "auth/src/client/adapters/local.ts",
    "import/src/device/local.ts",
    "apple/src/mobile/local.ts",
    "import/src/mobile/dev-tools.tsx",
    "mobile/src/features/import/fixtures.ts",
  ],
});
console.log(
  "Verified the iOS and Android release bundles include PostHog, RevenueCat, the phone's speech recognition, the store's review prompt, the old-app reader and the server client and exclude the local adapters, and that the preview and production profiles and launch colours are right, and that the native fingerprint covers no app code, contracts, wording or version number, and that every iOS build profile declares the entitlements tooling/release/apple-app-ids.ts lists.",
);
