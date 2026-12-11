import { writeFileSync } from "node:fs";
import { shortcutPhrases, widgetStrings } from "../src/features/widgets/strings.ts";

const shared = new URL("../targets/widget/_shared/", import.meta.url);
writeFileSync(new URL("Localizable.xcstrings", shared), widgetStrings());
writeFileSync(new URL("AppShortcuts.xcstrings", shared), shortcutPhrases());
