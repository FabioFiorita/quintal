import { actionEmail, resendEmail, type SendEmail } from "@quintal/email";
import { invitedQuery } from "@tastik/contracts";
import { translator } from "@tastik/i18n";
import { tastikEmail } from "../accounts/email.ts";
import type { InvitationEmail } from "./domain.ts";

export function invitationEmails(send: SendEmail, origin: string) {
  return async ({ to, locale, listName, from }: InvitationEmail) => {
    const t = translator(locale);
    const values = { list: listName, from };
    try {
      await send({
        to,
        ...actionEmail(tastikEmail.brand, {
          locale,
          subject: t("invitationEmail.subject", values),
          preheader: t("invitationEmail.preheader"),
          heading: t("invitationEmail.heading", values),
          intro: t("invitationEmail.intro"),
          action: { label: t("invitationEmail.action"), url: `${origin}/app/?${invitedQuery}` },
          fallback: t("email.fallback"),
          ignore: t("invitationEmail.ignore", { from }),
        }),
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
  return invitationEmails(resendEmail({ apiKey, from: tastikEmail.from }, request), origin);
}
