import { accountEmails, emailConfirmedPage, type SendAccountEmail } from "@quintal/auth/server";
import { resendEmail } from "@quintal/email";
import { translator } from "@tastik/i18n";

export const tastikEmail = {
  from: "Tastik <account@tastik.fabiofiorita.com>",
  brand: { name: "Tastik", accent: "#bb4d00", onAccent: "#fffbeb" },
};

export const tastikEmailConfirmed = emailConfirmedPage({
  translate: (locale, key) => translator(locale)(key),
  brand: tastikEmail.brand,
});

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
