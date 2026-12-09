import {
  accountEmails,
  emailConfirmedPage,
  resetPasswordPage,
  type SendAccountEmail,
} from "@quintal/auth/server";
import { resendEmail } from "@quintal/email";
import { appStoreSubscriptionsUrl, trialEndingEmail } from "@quintal/subscriptions/server";
import { phoneSchemes } from "@capshug/contracts";
import { translator } from "@capshug/i18n";

export const capshugEmail = {
  from: "Capshug <account@capshug.fabiofiorita.com>",
  brand: { name: "Capshug", accent: "#6d3be6", onAccent: "#ffffff" },
};

const capshugPageBrand = { ...capshugEmail.brand, darkAccent: "#bba4ff" };

export const capshugEmailConfirmed = emailConfirmedPage({
  translate: (locale, key) => translator(locale)(key),
  brand: capshugPageBrand,
  appLink: `${phoneSchemes[0]}://`,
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
    words: (locale, { endsOn }) => {
      const t = translator(locale);
      return {
        subject: t("trialEmail.subject", { date: endsOn }),
        preheader: t("trialEmail.preheader", { date: endsOn }),
        heading: t("trialEmail.heading"),
        intro: t("trialEmail.intro", { date: endsOn }),
        keep: t("trialEmail.keep"),
        fallback: t("email.fallback"),
      };
    },
    manage: {
      app_store: {
        url: appStoreSubscriptionsUrl,
        words: (locale) => ({
          how: translator(locale)("trialEmail.manageOnPhone"),
          action: translator(locale)("trialEmail.openSubscriptions"),
        }),
      },
    },
  });
}
