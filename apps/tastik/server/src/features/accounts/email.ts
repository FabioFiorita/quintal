import { translator, type Locale } from "@tastik/i18n";

export interface SignInCodeMessage {
  email: string;
  code: string;
  locale: Locale;
}

export type SendSignInCode = (message: SignInCodeMessage) => Promise<void>;

export function localeFrom(acceptLanguage: string | null | undefined): Locale {
  return acceptLanguage?.trim().toLowerCase().startsWith("pt") ? "pt-BR" : "en";
}

export function resendSignInCodes(apiKey: string): SendSignInCode {
  return async ({ email, code, locale }) => {
    const t = translator(locale);
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
      body: JSON.stringify({
        from: "Tastik <sign-in@tastik.fabiofiorita.com>",
        to: [email],
        subject: t("signInEmail.subject", { code }),
        text: t("signInEmail.body", { code }),
      }),
    });
    if (!response.ok)
      throw new Error(`Resend refused the sign-in email with HTTP ${response.status}.`);
  };
}
