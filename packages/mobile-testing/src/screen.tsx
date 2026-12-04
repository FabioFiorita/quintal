import type { ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach } from "vitest";
import { setUses24hourClock } from "./native/expo-localization.ts";
import { forgetRouterNavigations } from "./native/expo-router.tsx";
import { setPlatform } from "./native/react-native.tsx";

export function useScreenRoot() {
  const state = {} as { root: Root; container: HTMLDivElement };

  beforeEach(() => {
    forgetRouterNavigations();
    setPlatform("ios");
    setUses24hourClock(false);
    state.container = document.createElement("div");
    document.body.append(state.container);
    state.root = createRoot(state.container);
  });

  afterEach(() => {
    state.root.unmount();
    state.container.remove();
    for (const dialog of document.querySelectorAll(
      'body > [role="dialog"], [role="alertdialog"]',
    )) {
      dialog.remove();
    }
  });

  return {
    render: (screen: ReactNode) => state.root.render(screen),
  };
}
