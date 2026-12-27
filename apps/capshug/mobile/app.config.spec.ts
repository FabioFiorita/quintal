import { existsSync, readFileSync } from "node:fs";
import { wording } from "@capshug/i18n";
import { shortcutPhrases, widgetStrings } from "@quintal/apple";
import { expect, test } from "vitest";
import {
  phoneConfigTests,
  phoneWidgetTests,
  pluginOptions,
} from "../../../tooling/checks/phone-config-testing.ts";
import { mobileTokens } from "../../../tooling/lint/mobile-tokens.ts";
import { appGroup } from "./identity.ts";
import { alarmTint } from "./src/integrations/alarms/tint.ts";
import config from "./app.config.ts";
import { appShortcuts } from "./src/features/widgets/shortcuts.ts";
import { sessionKey } from "./src/session-key.ts";

const mobile = new URL("./", import.meta.url);

phoneConfigTests({ mobile, config, siriNames: ["Caps Hug", "Cap Hug"] });
phoneWidgetTests({
  app: "capshug",
  mobile,
  config,
  strings: {
    "Localizable.xcstrings": widgetStrings(wording),
    "AppShortcuts.xcstrings": shortcutPhrases(wording),
  },
  shortcuts: appShortcuts,
});

test("REM-6: the phone wakes for a silent push, so a reminder taken elsewhere goes away", () => {
  expect(pluginOptions(config, "expo-notifications")).toEqual({
    enableBackgroundRemoteNotifications: true,
  });
});

test("SYS-1: the Next medicine widget reads the app's App Group and session, and wears its colours", async () => {
  const swift = readFileSync(
    new URL("./targets/widget/_shared/Capshug.swift", import.meta.url),
    "utf8",
  );
  expect(swift).toContain(`hasPrefix("com.fabiofiorita.capshug.preview")`);
  expect(swift).toContain(`? "group.com.fabiofiorita.capshug.preview"`);
  expect(swift).toContain(`: "${appGroup}"`);
  expect(swift).toContain(`static let sessionKey = "${sessionKey}"`);
  const theme = mobileTokens(readFileSync(new URL("./src/ui/theme.css", import.meta.url), "utf8"));
  const color = (name: string) => {
    const [light, dark] = [theme.light.get(name), theme.dark.get(name)].map((token) =>
      token?.value.replace("#", "0x"),
    );
    return `Color(light: ${light}, dark: ${dark})`;
  };
  expect(swift, "The widget's Take button uses the app's violet in light and dark").toContain(
    `static let violet = ${color("--primary")}`,
  );
  expect(swift, "The widgets word a running-low stock in the app's colour for it").toContain(
    `static let runningLow = ${color("--running-low")}`,
  );
  const islandViolet = theme.dark.get("--selected")?.value;
  expect(
    alarmTint,
    "AlarmKit draws the alarm's title and app name in its tint on the Dynamic Island, which is always black, so alarms use the dark theme's light violet, --selected in src/ui/theme.css",
  ).toBe(islandViolet);
  const luminance = (hex: string) => {
    const [r = 0, g = 0, b = 0] = (hex.match(/[0-9a-f]{2}/gi) ?? []).map((pair) => {
      const channel = Number.parseInt(pair, 16) / 255;
      return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  expect(
    (luminance(alarmTint) + 0.05) / 0.05,
    "The alarm's tint must read on the Dynamic Island's black at 4.5:1 or more",
  ).toBeGreaterThanOrEqual(4.5);
});

test("SYS-8: a medicine tapped in Spotlight opens Capshug on its page through the app's router", () => {
  const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
  expect(
    read("./targets/widget/_shared/Siri.swift"),
    "OpenMedicineIntent hands /medicines/<id> to the app's router with RequestedPages from @quintal/apple",
  ).toContain('RequestedPages.open("/medicines/\\(target.id)")');
  expect(
    existsSync(new URL("./src/app/(tabs)/(medicines)/medicines/[medicineId].tsx", import.meta.url)),
    "Spotlight opens /medicines/<id>; keep the medicine page at that route or change OpenMedicineIntent with it",
  ).toBe(true);
});
