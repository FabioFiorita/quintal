import {
  accountEmails,
  emailConfirmedPage,
  resetPasswordPage,
  type SendAccountEmail,
} from "@quintal/auth/server";
import { resendEmail } from "@quintal/email";
import { appStoreSubscriptionsUrl, trialEndingEmail } from "@quintal/subscriptions/server";
import { translator } from "@capshug/i18n";

export const capshugEmail = {
  from: "Capshug <account@capshug.fabiofiorita.com>",
  brand: { name: "Capshug", accent: "#6d3be6", onAccent: "#ffffff" },
};

const capshugPageBrand = { ...capshugEmail.brand, darkAccent: "#bba4ff" };

export const capshugEmailConfirmed = emailConfirmedPage({
  translate: (locale, key) => translator(locale)(key),
  brand: capshugPageBrand,
});

export const capshugResetPassword = resetPasswordPage({
  translate: (locale, key) => translator(locale)(key),
  brand: capshugPageBrand,
});

export function resendAccountEmails(
  apiKey: string,
  request: typeof fetch = fetch,
): SendAccountEmail {
  return accountEmails({
    send: resendEmail({ apiKey, from: capshugEmail.from }, request),
    translate: (locale, key) => translator(locale)(key),
    brand: capshugEmail.brand,
  });
}

export function capshugTrialEnding() {
  return trialEndingEmail({
    brand: capshugEmail.brand,
    words: (locale, { day, endsAt, cancelBy }) => {
      const t = translator(locale);
      return {
        subject: t("trialEmail.subject", { day }),
        preheader: t("trialEmail.preheader", { cancelBy }),
        heading: t("trialEmail.heading"),
        intro: t("trialEmail.intro", { endsAt, cancelBy }),
        keep: t("trialEmail.keep"),
        fallback: t("email.fallback"),
      };
    },
    cancel: {
      app_store: {
        url: appStoreSubscriptionsUrl,
        words: (locale) => ({
          how: translator(locale)("trialEmail.cancelOnPhone"),
          action: translator(locale)("trialEmail.openSubscriptions"),
        }),
      },
    },
  });
}
