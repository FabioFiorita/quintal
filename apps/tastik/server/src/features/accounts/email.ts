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

export function resendAccountEmails(apiKey: string): SendAccountEmail {
  return async ({ kind, email, link, locale }) => {
    const t = translator(locale);
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
      body: JSON.stringify({
        from: "Tastik <account@tastik.fabiofiorita.com>",
        to: [email],
        subject: t(wording[kind].subject),
        text: t(wording[kind].body, { link }),
      }),
    });
    if (!response.ok)
      throw new Error(`Resend refused the ${kind} email with HTTP ${response.status}.`);
  };
}
