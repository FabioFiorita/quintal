import { resendEmail } from "@quintal/email";
import { translator, type Locale } from "@tastik/i18n";

export type AccountEmailKind = "verify_email" | "reset_password";

export interface AccountEmail {
  kind: AccountEmailKind;
  email: string;
  link: string;
  locale: Locale;
}

export type SendAccountEmail = (message: AccountEmail) => Promise<void>;

export function localeFrom(acceptLanguage: string | null | undefined): Locale {
  return acceptLanguage?.trim().toLowerCase().startsWith("pt") ? "pt-BR" : "en";
}

const wording = {
  verify_email: { subject: "verifyEmail.subject", body: "verifyEmail.body" },
  reset_password: { subject: "resetEmail.subject", body: "resetEmail.body" },
} as const;

export function resendAccountEmails(
  apiKey: string,
  request: typeof fetch = fetch,
): SendAccountEmail {
  const send = resendEmail({ apiKey, from: "Tastik <account@tastik.fabiofiorita.com>" }, request);
  return async ({ kind, email, link, locale }) => {
    const t = translator(locale);
    await send({
      to: email,
      subject: t(wording[kind].subject),
      text: t(wording[kind].body, { link }),
    });
  };
}
