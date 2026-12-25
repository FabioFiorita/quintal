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

const wordKeys = {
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
  | (typeof wordKeys)[AccountEmailKind][keyof typeof wordKeys.verify_email]
  | "email.fallback";

export type ServerWording<Key extends string> = Readonly<
  Record<Locale, Readonly<Record<Key, string>>>
>;

export function accountEmails({
  send,
  wording,
  brand,
}: {
  send: SendEmail;
  wording: ServerWording<AccountEmailWording>;
  brand: EmailBrand;
}): SendAccountEmail {
  return async ({ kind, email, link, locale }) => {
    const words = wordKeys[kind];
    const t = (key: AccountEmailWording) => wording[locale][key];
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
