import { writeFileSync } from "node:fs";
import { wording } from "@capshug/i18n";
import { shortcutPhrases, widgetStrings } from "@quintal/apple";

const shared = new URL("../targets/widget/_shared/", import.meta.url);
writeFileSync(new URL("Localizable.xcstrings", shared), widgetStrings(wording));
writeFileSync(new URL("AppShortcuts.xcstrings", shared), shortcutPhrases(wording));
