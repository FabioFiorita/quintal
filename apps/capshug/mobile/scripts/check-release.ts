import { checkPhoneRelease } from "../../../../tooling/checks/phone-release.ts";
import config from "../app.config.ts";

checkPhoneRelease({
  mobile: new URL("../", import.meta.url),
  config,
  env: {
    EXPO_PUBLIC_POSTHOG_KEY: "phc_bundle_contract_test",
    EXPO_PUBLIC_CAPSHUG_SERVER: "https://capshug.invalid",
    EXPO_PUBLIC_REVENUECAT_KEY: "test_bundle_contract",
  },
  includes: [
    "integrations/src/mobile/posthog.ts",
    "node_modules/posthog-react-native/dist/posthog-rn.js",
    "integrations/src/mobile/error-reporting.ts",
    "integrations/src/error-reporting/reports.ts",
    "mobile/src/integrations/share/expo.ts",
    "client/src/features/medicines/adapters/http.ts",
    "auth/src/client/adapters/http.ts",
    "integrations/src/speech/mobile.ts",
    "mobile/src/integrations/photo-picker/expo.ts",
    "subscriptions/src/mobile/purchases/revenuecat.ts",
    "mobile/src/integrations/first-run/device.ts",
    "mobile/src/integrations/notifications/expo.ts",
    "integrations/src/review/mobile.ts",
    "apple/src/mobile/native.ts",
  ],
  excludes: [
    "mobile/src/development.ts",
    "mobile/src/development-tools.ts",
    "subscriptions/src/mobile/dev-tools.tsx",
    "integrations/src/mobile/local.ts",
    "integrations/src/error-reporting/local.ts",
    "mobile/src/integrations/share/local.ts",
    "client/src/features/medicines/adapters/local.ts",
    "server/domain.ts",
    "server/src/features/doses/domain.ts",
    "server/src/features/medicines/domain.ts",
    "api/src/client/local.ts",
    "auth/src/client/adapters/local.ts",
    "integrations/src/speech/local.ts",
    "apple/src/mobile/local.ts",
    "mobile/src/integrations/photo-picker/local.ts",
    "mobile/src/development-drafts.ts",
    "subscriptions/src/mobile/purchases/local.tsx",
    "mobile/src/integrations/purchases/local.ts",
    "mobile/src/integrations/first-run/local.ts",
    "mobile/src/integrations/notifications/local.ts",
    "integrations/src/review/local.ts",
  ],
});
console.log(
  "Verified the iOS and Android release bundles include PostHog, RevenueCat, the phone's speech recognizer, photo picker, file sharing, first-run memory, notifications and the store's review prompt, and the server client, and exclude the local adapters and the server's domain code, and that the preview and production profiles and launch colours are right, and that the native fingerprint covers no app code, contracts, wording or version number, and that every iOS build profile declares the entitlements tooling/release/apple-app-ids.ts lists.",
);
