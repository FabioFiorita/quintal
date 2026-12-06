import {
  accountEmails,
  emailConfirmedPage,
  resetPasswordPage,
  type SendAccountEmail,
} from "@quintal/auth/server";
import { resendEmail } from "@quintal/email";
import { translator } from "@capshug/i18n";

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
