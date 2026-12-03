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

const link = "https://tastik.test/reset?token=abc";

test.each([
  {
    locale: "en" as const,
    subject: "Reset your Tastik password",
    text: `Open this link to set a new password for Tastik. It works once, for 1 hour:\n\n${link}\n\nIf you didn't ask for it, you can ignore this email. Your password stays the same.`,
  },
  {
    locale: "pt-BR" as const,
    subject: "Redefina sua senha do Tastik",
    text: `Abra este link para criar uma senha nova no Tastik. Ele vale uma vez, por 1 hora:\n\n${link}\n\nSe você não pediu, pode ignorar este e-mail. Sua senha continua a mesma.`,
  },
])(
  "sends the $locale reset email to Resend from the Tastik account address",
  async ({ locale, subject, text }) => {
    const { requests, send } = capturing();
    await send({ kind: "reset_password", email: "ana@example.com", link, locale });
    expect(requests).toHaveLength(1);
    const [sent] = requests;
    expect(sent?.method).toBe("POST");
    expect(sent?.url).toBe("https://api.resend.com/emails");
    expect(sent?.headers.get("authorization")).toBe("Bearer re_test");
    expect(sent?.headers.get("content-type")).toBe("application/json");
    expect(await sent?.text()).toBe(
      JSON.stringify({
        from: "Tastik <account@tastik.fabiofiorita.com>",
        to: ["ana@example.com"],
        subject,
        text,
      }),
    );
  },
);
