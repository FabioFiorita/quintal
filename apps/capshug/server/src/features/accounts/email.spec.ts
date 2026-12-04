import { expect, test } from "vitest";
import { resendAccountEmails } from "./email.ts";

function capturing() {
  const requests: Request[] = [];
  const request: typeof fetch = async (input, init) => {
    requests.push(new Request(input, init));
    return Response.json({ id: "email-1" });
  };
  return { requests, send: resendAccountEmails("re_test", request) };
}

const link = "https://capshug.test/api/auth/reset-password/abc";

test.each([
  {
    kind: "verify_email" as const,
    locale: "en" as const,
    subject: "Confirm your email for Capshug",
    text: `Welcome to Capshug. Open this link to confirm your email address:\n\n${link}\n\nIf you didn't create a Capshug account, you can ignore this email.`,
  },
  {
    kind: "verify_email" as const,
    locale: "pt-BR" as const,
    subject: "Confirme seu e-mail no Capshug",
    text: `Boas-vindas ao Capshug. Abra este link para confirmar o seu e-mail:\n\n${link}\n\nSe você não criou uma conta no Capshug, pode ignorar este e-mail.`,
  },
  {
    kind: "reset_password" as const,
    locale: "en" as const,
    subject: "Reset your Capshug password",
    text: `Open this link to set a new password for Capshug. It works once, for 1 hour:\n\n${link}\n\nIf you didn't ask for it, you can ignore this email. Your password stays the same.`,
  },
  {
    kind: "reset_password" as const,
    locale: "pt-BR" as const,
    subject: "Redefina sua senha do Capshug",
    text: `Abra este link para criar uma senha nova no Capshug. Ele vale uma vez, por 1 hora:\n\n${link}\n\nSe você não pediu, pode ignorar este e-mail. Sua senha continua a mesma.`,
  },
])(
  "sends the $locale $kind email to Resend from the Capshug account address",
  async ({ kind, locale, subject, text }) => {
    const { requests, send } = capturing();
    await send({ kind, email: "ana@example.com", link, locale });
    expect(requests).toHaveLength(1);
    const [sent] = requests;
    expect(sent?.method).toBe("POST");
    expect(sent?.url).toBe("https://api.resend.com/emails");
    expect(sent?.headers.get("authorization")).toBe("Bearer re_test");
    expect(sent?.headers.get("content-type")).toBe("application/json");
    expect(await sent?.text()).toBe(
      JSON.stringify({
        from: "Capshug <account@capshug.fabiofiorita.com>",
        to: ["ana@example.com"],
        subject,
        text,
      }),
    );
  },
);
