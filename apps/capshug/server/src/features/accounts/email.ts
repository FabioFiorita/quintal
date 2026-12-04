import type { SendAccountEmail } from "@quintal/auth/server";
import { resendEmail } from "@quintal/email";
import { translator } from "@capshug/i18n";

const wording = {
  verify_email: { subject: "verifyEmail.subject", body: "verifyEmail.body" },
  reset_password: { subject: "resetEmail.subject", body: "resetEmail.body" },
} as const;

export function resendAccountEmails(
  apiKey: string,
  request: typeof fetch = fetch,
): SendAccountEmail {
  const send = resendEmail({ apiKey, from: "Capshug <account@capshug.fabiofiorita.com>" }, request);
  return async ({ kind, email, link, locale }) => {
    const t = translator(locale);
    await send({
      to: email,
      subject: t(wording[kind].subject),
      text: t(wording[kind].body, { link }),
    });
  };
}
