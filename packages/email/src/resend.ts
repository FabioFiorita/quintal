import type { RenderedEmail } from "./action-email.ts";

export interface Email extends RenderedEmail {
  to: string;
  onceKey?: string;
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
  return async ({ to, subject, html, text, onceKey }) => {
    const headers = new Headers({
      authorization: `Bearer ${apiKey}`,
      "content-type": "application/json",
    });
    if (onceKey) headers.set("idempotency-key", onceKey);
    const response = await request("https://api.resend.com/emails", {
      method: "POST",
      headers,
      body: JSON.stringify({ from, to: [to], subject, html, text }),
    });
    if (!response.ok) throw new Error(`Resend refused the email with HTTP ${response.status}.`);
  };
}
