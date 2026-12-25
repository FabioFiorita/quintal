// Oxlint's JS plugin API is alpha, so each rule has a test beside it that fails if an upgrade breaks the API.
import noSleepHelpers from "./no-sleep-helpers.ts";
import noTestOverrides from "./no-test-overrides.ts";
import noWallClock from "./no-wall-clock.ts";
import oneLanguagePerScreen from "./one-language-per-screen.ts";

export default {
  meta: { name: "test-rules" },
  rules: {
    "no-test-overrides": noTestOverrides,
    "no-sleep-helpers": noSleepHelpers,
    "no-wall-clock": noWallClock,
    "one-language-per-screen": oneLanguagePerScreen,
  },
};
