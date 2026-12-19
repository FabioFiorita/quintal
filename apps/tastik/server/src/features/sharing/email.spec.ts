import { expect, test } from "vitest";
import { resendInvitationEmails } from "./email.ts";

function capturing() {
  const requests: Request[] = [];
  const request: typeof fetch = async (input, init) => {
    requests.push(new Request(input, init));
    return Response.json({ id: "email-1" });
  };
  return { requests, send: resendInvitationEmails("re_test", "https://tastik.test", request) };
}

test.each([
  {
    locale: "en" as const,
    subject: 'Ana shared "Feira" with you on Tastik',
    heading: "Ana shared &quot;Feira&quot; with you",
    button: "Open Tastik",
    text: `Ana shared "Feira" with you\n\nTo accept, sign in to Tastik or create an account with this email address. The invitation is waiting there.\n\nOpen Tastik:\nhttps://tastik.test/app/?invited=1\n\nIf you don't know Ana, you can ignore this email.\n\n— Tastik`,
  },
  {
    locale: "pt-BR" as const,
    subject: 'Ana compartilhou "Feira" com você no Tastik',
    heading: "Ana compartilhou &quot;Feira&quot; com você",
    button: "Abrir o Tastik",
    text: `Ana compartilhou "Feira" com você\n\nPara aceitar, entre no Tastik ou crie uma conta com este e-mail. O convite estará esperando lá.\n\nAbrir o Tastik:\nhttps://tastik.test/app/?invited=1\n\nSe você não conhece Ana, pode ignorar este e-mail.\n\n— Tastik`,
  },
])(
  "emails the $locale invitation as Tastik-branded HTML and plain text",
  async ({ locale, subject, heading, button, text }) => {
    const { requests, send } = capturing();
    await send({ to: "bea@example.com", locale, listName: "Feira", from: "Ana" });
    const [sent] = requests;
    const body = (await sent?.json()) as Record<string, unknown>;
    expect(body).toEqual({
      from: "Tastik <account@tastik.fabiofiorita.com>",
      to: ["bea@example.com"],
      subject,
      html: expect.any(String),
      text,
    });
    const html = String(body.html);
    expect(html).toContain(`<html lang="${locale}" dir="ltr"`);
    expect(html).toContain(`>${heading}</h1>`);
    expect(html).toContain(`<a href="https://tastik.test/app/?invited=1" target="_blank"`);
    expect(html).toContain(`>${button}</a>`);
  },
);

test("list and owner names are shown as text, never as markup", async () => {
  const { requests, send } = capturing();
  await send({
    to: "bea@example.com",
    locale: "en",
    listName: `<script>alert("x")</script>`,
    from: `Ana & 'Bea'`,
  });
  const [sent] = requests;
  const body = (await sent?.json()) as Record<string, string>;
  expect(body.subject).toBe(`Ana & 'Bea' shared "<script>alert("x")</script>" with you on Tastik`);
  expect(body.html).not.toContain("<script");
  expect(body.html).toContain(
    "Ana &amp; &#39;Bea&#39; shared &quot;&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;&quot; with you",
  );
  expect(body.html).toContain(
    "If you don&#39;t know Ana &amp; &#39;Bea&#39;, you can ignore this email.",
  );
});
