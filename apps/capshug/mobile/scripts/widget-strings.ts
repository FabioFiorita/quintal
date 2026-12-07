import { writeFileSync } from "node:fs";
import { widgetStrings } from "../src/features/widgets/strings.ts";

writeFileSync(new URL("../targets/widget/Localizable.xcstrings", import.meta.url), widgetStrings());
