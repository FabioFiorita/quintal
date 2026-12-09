import {
  accountEmails,
  desktopSignInPage,
  emailConfirmedPage,
  type DesktopSignInOptions,
  type SendAccountEmail,
} from "@quintal/auth/server";
import { desktopSignInReturn, phoneSchemes } from "@tastik/contracts";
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
  appLink: `${phoneSchemes[0]}://`,
});

export const tastikDesktopSignIn: DesktopSignInOptions = {
  returnTo: desktopSignInReturn,
  page: desktopSignInPage({
    translate: (locale, key) => translator(locale)(key),
    brand: tastikEmail.brand,
  }),
};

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
      web: {
        url: `${origin}/app/account`,
        words: (locale) => ({
          how: translator(locale)("trialEmail.manageOnWeb"),
          action: translator(locale)("trialEmail.openAccount"),
        }),
      },
    },
  });
}
