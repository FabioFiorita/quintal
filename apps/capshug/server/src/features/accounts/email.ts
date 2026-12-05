import { accountEmails, type SendAccountEmail } from "@quintal/auth/server";
import { resendEmail } from "@quintal/email";
import { translator } from "@capshug/i18n";

export function resendAccountEmails(
  apiKey: string,
  request: typeof fetch = fetch,
): SendAccountEmail {
  return accountEmails({
    send: resendEmail({ apiKey, from: "Capshug <account@capshug.fabiofiorita.com>" }, request),
    translate: (locale, key) => translator(locale)(key),
    brand: { name: "Capshug", accent: "#6d3be6", onAccent: "#ffffff" },
  });
}
