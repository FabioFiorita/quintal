import { actionEmail, type EmailBrand, type SendEmail } from "@quintal/email";

export type AccountEmailKind = "verify_email" | "reset_password";

export type AccountEmailLocale = "en" | "pt-BR";

export interface AccountEmail {
  kind: AccountEmailKind;
  email: string;
  link: string;
  locale: AccountEmailLocale;
}

export type SendAccountEmail = (message: AccountEmail) => Promise<void>;

export function localeFrom(acceptLanguage: string | null | undefined): AccountEmailLocale {
  return acceptLanguage?.trim().toLowerCase().startsWith("pt") ? "pt-BR" : "en";
}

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

export type TranslateAccountEmail = (
  locale: AccountEmailLocale,
  key: AccountEmailWording,
) => string;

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
