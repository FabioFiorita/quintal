import { actionEmail, type EmailBrand, type SendEmail } from "@quintal/email";
import type { Locale } from "@quintal/i18n/locales";

export type AccountEmailKind = "verify_email" | "reset_password";

export interface AccountEmail {
  kind: AccountEmailKind;
  email: string;
  link: string;
  locale: Locale;
}

export type SendAccountEmail = (message: AccountEmail) => Promise<void>;

const wording = {
  verify_email: {
    subject: "verifyEmail.subject",
    preheader: "verifyEmail.preheader",
    heading: "verifyEmail.heading",
    intro: "verifyEmail.intro",
    action: "verifyEmail.action",
    ignore: "verifyEmail.ignore",
  },
  reset_password: {
    subject: "resetEmail.subject",
    preheader: "resetEmail.preheader",
    heading: "resetEmail.heading",
    intro: "resetEmail.intro",
    action: "resetEmail.action",
    ignore: "resetEmail.ignore",
  },
} as const;

export type AccountEmailWording =
  | (typeof wording)[AccountEmailKind][keyof typeof wording.verify_email]
  | "email.fallback";

export type TranslateAccountEmail = (locale: Locale, key: AccountEmailWording) => string;

export function accountEmails({
  send,
  translate,
  brand,
}: {
  send: SendEmail;
  translate: TranslateAccountEmail;
  brand: EmailBrand;
}): SendAccountEmail {
  return async ({ kind, email, link, locale }) => {
    const words = wording[kind];
    const t = (key: AccountEmailWording) => translate(locale, key);
    await send({
      to: email,
      ...actionEmail(brand, {
        locale,
        subject: t(words.subject),
        preheader: t(words.preheader),
        heading: t(words.heading),
        intro: t(words.intro),
        action: { label: t(words.action), url: link },
        fallback: t("email.fallback"),
        ignore: t(words.ignore),
      }),
    });
  };
}
