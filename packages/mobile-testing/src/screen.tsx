import type { ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach } from "vitest";
import { forgetRouterNavigations } from "./native/expo-router.tsx";

export function useScreenRoot() {
  const state = {} as { root: Root; container: HTMLDivElement };

  beforeEach(() => {
    forgetRouterNavigations();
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
