export interface Email {
  to: string;
  subject: string;
  text: string;
}

export type SendEmail = (email: Email) => Promise<void>;

export interface ResendSender {
  apiKey: string;
  from: string;
}

export function resendEmail(
  { apiKey, from }: ResendSender,
  request: typeof fetch = fetch,
): SendEmail {
  return async ({ to, subject, text }) => {
    const response = await request("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
      body: JSON.stringify({ from, to: [to], subject, text }),
    });
    if (!response.ok) throw new Error(`Resend refused the email with HTTP ${response.status}.`);
  };
}
