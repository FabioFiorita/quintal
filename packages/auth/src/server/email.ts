import type { SendEmail } from "@quintal/email";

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
  verify_email: { subject: "verifyEmail.subject", body: "verifyEmail.body" },
  reset_password: { subject: "resetEmail.subject", body: "resetEmail.body" },
} as const;

export type AccountEmailWording =
  (typeof wording)[AccountEmailKind][keyof typeof wording.verify_email];

export type TranslateAccountEmail = (
  locale: AccountEmailLocale,
  key: AccountEmailWording,
  values: { link: string },
) => string;

export function accountEmails({
  send,
  translate,
}: {
  send: SendEmail;
  translate: TranslateAccountEmail;
}): SendAccountEmail {
  return async ({ kind, email, link, locale }) => {
    await send({
      to: email,
      subject: translate(locale, wording[kind].subject, { link }),
      text: translate(locale, wording[kind].body, { link }),
    });
  };
}
