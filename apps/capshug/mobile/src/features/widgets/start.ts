import { keepAppleWidgetsCurrent } from "@quintal/apple/mobile";
import { appGroup } from "../../../identity.ts";
import { appShortcuts } from "./shortcuts.ts";
import { doseWidgetSource, type WidgetSourceOptions } from "./source.ts";

export function startWidgets(options: WidgetSourceOptions) {
  keepAppleWidgetsCurrent(doseWidgetSource(options), { appGroup, shortcuts: appShortcuts });
}
