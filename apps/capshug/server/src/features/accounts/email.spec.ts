import { resendEmail } from "@quintal/email";
import { expect, test } from "vitest";
import { capshugAccountEmails, capshugEmail } from "./email.ts";

function capturing() {
  const requests: Request[] = [];
  const request: typeof fetch = async (input, init) => {
    requests.push(new Request(input, init));
    return Response.json({ id: "email-1" });
  };
  const resend = resendEmail({ apiKey: "re_test", from: capshugEmail.from }, request);
  return { requests, send: capshugAccountEmails(resend) };
}

const link = "https://capshug.test/api/auth/reset-password/abc?callbackURL=/app&lang=pt";
const escapedLink = "https://capshug.test/api/auth/reset-password/abc?callbackURL=/app&amp;lang=pt";

test.each([
  {
    kind: "verify_email" as const,
    locale: "en" as const,
    subject: "Confirm your email for Capshug",
    button: "Confirm email",
    text: `Confirm your email\n\nWelcome to Capshug. Confirm that this email address is yours, and your account is ready.\n\nConfirm email:\n${link}\n\nIf you didn't create a Capshug account, you can ignore this email.\n\n— Capshug`,
  },
  {
    kind: "verify_email" as const,
    locale: "pt-BR" as const,
    subject: "Confirme seu e-mail no Capshug",
    button: "Confirmar e-mail",
    text: `Confirme seu e-mail\n\nBoas-vindas ao Capshug. Confirme que este e-mail é seu e sua conta fica pronta.\n\nConfirmar e-mail:\n${link}\n\nSe você não criou uma conta no Capshug, pode ignorar este e-mail.\n\n— Capshug`,
  },
  {
    kind: "reset_password" as const,
    locale: "en" as const,
    subject: "Reset your Capshug password",
    button: "Reset password",
    text: `Reset your password\n\nUse the button below to choose a new password. The link works once, for 1 hour.\n\nReset password:\n${link}\n\nIf you didn't ask for this, you can ignore this email. Your password stays the same.\n\n— Capshug`,
  },
  {
    kind: "reset_password" as const,
    locale: "pt-BR" as const,
    subject: "Redefina sua senha do Capshug",
    button: "Redefinir senha",
    text: `Redefina sua senha\n\nUse o botão abaixo para escolher uma senha nova. O link vale uma vez, por 1 hora.\n\nRedefinir senha:\n${link}\n\nSe você não pediu, pode ignorar este e-mail. Sua senha continua a mesma.\n\n— Capshug`,
  },
])(
  "sends the $locale $kind email as Capshug-branded HTML and plain text from the account address",
  async ({ kind, locale, subject, button, text }) => {
    const { requests, send } = capturing();
    await send({ kind, email: "ana@example.com", link, locale });
    expect(requests).toHaveLength(1);
    const [sent] = requests;
    expect(sent?.url).toBe("https://api.resend.com/emails");
    expect(sent?.headers.get("authorization")).toBe("Bearer re_test");
    const body = (await sent?.json()) as Record<string, unknown>;
    expect(body).toEqual({
      from: "Capshug <account@capshug.fabiofiorita.com>",
      to: ["ana@example.com"],
      subject,
      html: expect.any(String),
      text,
    });
    const html = String(body.html);
    expect(html).toContain(`<html lang="${locale}" dir="ltr"`);
    expect(html).toContain(`<title>${subject}</title>`);
    expect(html).toContain('bgcolor="#6d3be6"');
    expect(html).toMatch(new RegExp(`<a href="${escapeRegExp(escapedLink)}"[^>]*>${button}</a>`));
    expect(html).not.toContain(link);
  },
);

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
}
