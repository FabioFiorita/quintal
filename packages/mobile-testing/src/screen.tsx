import { createTranslator } from "@quintal/i18n";
import { createLanguage } from "@quintal/i18n/language";
import type { Locale } from "@quintal/i18n/locales";
import { screenWording } from "@quintal/ui/wording";
import type { ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach } from "vitest";
import { page } from "vitest/browser";
import { setUses24hourClock } from "./native/expo-localization.ts";
import { forgetRouterNavigations } from "./native/expo-router.tsx";
import { forgetWindowBackground } from "./native/expo-system-ui.ts";
import { forgetScreenReaderAnnouncements, setSystemVersion } from "./native/react-native.tsx";
import { setKeyboardVisible } from "./native/react-native-keyboard-controller.tsx";
import { setSafeAreaInsets } from "./native/react-native-safe-area-context.tsx";
import { resetAppearance } from "./native/uniwind.tsx";

const phoneWindow = { width: 414, height: 896 } as const;

export function useScreenRoot(wording: Parameters<typeof createTranslator>[0] = screenWording) {
  const { LanguageProvider } = createLanguage(createTranslator(wording));
  const state = {} as { root: Root; container: HTMLDivElement };

  beforeEach(async () => {
    await page.viewport(phoneWindow.width, phoneWindow.height);
    forgetRouterNavigations();
    setSystemVersion();
    forgetScreenReaderAnnouncements();
    setSafeAreaInsets();
    setKeyboardVisible(false);
    setUses24hourClock(false);
    resetAppearance();
    forgetWindowBackground();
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
    render: (screen: ReactNode, locale: Locale = "en") =>
      state.root.render(<LanguageProvider locale={locale}>{screen}</LanguageProvider>),
  };
}

export function selectField(field: string) {
  return page.getByRole("button", { name: new RegExp(`^${field}, `) }).first();
}

export async function choose(field: string, option: string) {
  await selectField(field).click();
  await page.getByRole("menu").getByRole("button", { name: option, exact: true }).click();
}
