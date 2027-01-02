import noOneTimePageChecks from "./no-one-time-page-checks.ts";
import noSleepHelpers from "./no-sleep-helpers.ts";
import noTestOverrides from "./no-test-overrides.ts";
import noWallClock from "./no-wall-clock.ts";
import oneLanguagePerScreen from "./one-language-per-screen.ts";

export default {
  meta: { name: "test-rules" },
  rules: {
    "no-test-overrides": noTestOverrides,
    "no-one-time-page-checks": noOneTimePageChecks,
    "no-sleep-helpers": noSleepHelpers,
    "no-wall-clock": noWallClock,
    "one-language-per-screen": oneLanguagePerScreen,
  },
};
