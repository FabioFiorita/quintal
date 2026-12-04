import { resendEmail, type SendEmail } from "@quintal/email";
import { translator } from "@tastik/i18n";
import type { InvitationEmail } from "./domain.ts";

export function invitationEmails(send: SendEmail, origin: string) {
  return async ({ to, locale, listName, from }: InvitationEmail) => {
    const t = translator(locale);
    const values = { list: listName, from, link: `${origin}/app/` };
    try {
      await send({
        to,
        subject: t("invitationEmail.subject", values),
        text: t("invitationEmail.body", values),
      });
    } catch (error) {
      console.error(
        "The invitation email wasn't sent; the invitation still shows in the app.",
        error,
      );
    }
  };
}

export function resendInvitationEmails(
  apiKey: string,
  origin: string,
  request: typeof fetch = fetch,
) {
  return invitationEmails(
    resendEmail({ apiKey, from: "Tastik <account@tastik.fabiofiorita.com>" }, request),
    origin,
  );
}
