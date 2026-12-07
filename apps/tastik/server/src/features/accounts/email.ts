import { accountEmails, emailConfirmedPage, type SendAccountEmail } from "@quintal/auth/server";
import { resendEmail } from "@quintal/email";
import { appStoreSubscriptionsUrl, trialEndingEmail } from "@quintal/subscriptions/server";
import { translator } from "@tastik/i18n";

export const tastikEmail = {
  from: "Tastik <account@tastik.fabiofiorita.com>",
  brand: { name: "Tastik", accent: "#bb4d00", onAccent: "#fffbeb" },
};

export const tastikEmailConfirmed = emailConfirmedPage({
  translate: (locale, key) => translator(locale)(key),
  brand: tastikEmail.brand,
});

export function resendAccountEmails(
  apiKey: string,
  request: typeof fetch = fetch,
): SendAccountEmail {
  return accountEmails({
    send: resendEmail({ apiKey, from: tastikEmail.from }, request),
    translate: (locale, key) => translator(locale)(key),
    brand: tastikEmail.brand,
  });
}

export function tastikTrialEnding(origin: string) {
  return trialEndingEmail({
    brand: tastikEmail.brand,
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
      web: {
        url: `${origin}/app/account`,
        words: (locale) => ({
          how: translator(locale)("trialEmail.cancelOnWeb"),
          action: translator(locale)("trialEmail.openAccount"),
        }),
      },
    },
  });
}
