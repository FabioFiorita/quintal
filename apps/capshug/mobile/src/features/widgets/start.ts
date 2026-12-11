import { createAppleWidgetShelf } from "@quintal/apple/mobile";
import { focusManager } from "@tanstack/react-query";
import { Platform } from "react-native";
import appGroup from "../../../app-group.json" with { type: "json" };
import { keepWidgetsCurrent } from "./keep-current.ts";
import { appShortcuts } from "./shortcuts.ts";

type StartOptions = Omit<Parameters<typeof keepWidgetsCurrent>[0], "shelf" | "appReturns">;

export function startWidgets(options: StartOptions) {
  if (Platform.OS !== "ios") return;
  keepWidgetsCurrent({
    ...options,
    shelf: createAppleWidgetShelf(appGroup.id, { shortcuts: appShortcuts }),
    appReturns: (onReturn) =>
      focusManager.subscribe((focused) => {
        if (focused) onReturn();
      }),
  });
}
