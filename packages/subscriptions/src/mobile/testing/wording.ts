import { accountWording } from "@quintal/auth/wording";
import type { Locale } from "@quintal/i18n/locales";
import { screenWording } from "@quintal/ui/wording";
import { subscriptionWording } from "../../locales/index.ts";

const ofEachApp = {
  "deleteAccount.cancelsWeb": "Deleting also cancels your subscription.",
  "error.notSignedIn": "Sign in again.",
  "offline.needsConnection": "This change needs a connection.",
  "paywall.notYet": "No subscription yet.",
};

function wordsIn(locale: Locale) {
  return {
    ...screenWording[locale],
    ...accountWording("Example")[locale],
    ...subscriptionWording("Example")[locale],
    ...ofEachApp,
  };
}

export const exampleWording = { en: wordsIn("en"), "pt-BR": wordsIn("pt-BR") };
