import { writeFileSync } from "node:fs";
import { shortcutPhrases, widgetStrings } from "@quintal/apple";
import { wording } from "@tastik/i18n";

const shared = new URL("../targets/widget/_shared/", import.meta.url);
writeFileSync(new URL("Localizable.xcstrings", shared), widgetStrings(wording));
writeFileSync(new URL("AppShortcuts.xcstrings", shared), shortcutPhrases(wording));
