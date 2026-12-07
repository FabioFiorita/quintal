import {
  accountEmails,
  emailConfirmedPage,
  resetPasswordPage,
  type SendAccountEmail,
} from "@quintal/auth/server";
import { appStoreSubscriptionsUrl, trialEndingEmail } from "@quintal/subscriptions/server";
import { translator } from "@capshug/i18n";
import { siteOrigin } from "@capshug/i18n/site";
import { actionEmail, resendEmail } from "@quintal/email";
import type { IdleAccountEmail } from "../idle-accounts/job.ts";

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

export function capshugIdleAccount(): IdleAccountEmail {
  return {
    write(step, { locale, timeZone, deletesAt }) {
      const t = translator(locale);
      const day = new Intl.DateTimeFormat(locale, {
        month: "long",
        day: "numeric",
        timeZone: timeZone ?? "UTC",
      }).format(new Date(deletesAt));
      const first = step === "first_warning";
      return actionEmail(capshugEmail.brand, {
        locale,
        subject: t(first ? "idleAccount.firstSubject" : "idleAccount.finalSubject", { day }),
        preheader: t("idleAccount.preheader"),
        heading: first ? t("idleAccount.firstHeading", { day }) : t("idleAccount.finalHeading"),
        intro: t("idleAccount.intro", { day }),
        action: { label: t("idleAccount.getApp"), url: siteOrigin },
        fallback: t("email.fallback"),
        ignore: t("idleAccount.ignore"),
      });
    },
  };
}
