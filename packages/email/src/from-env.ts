import { keptEmail, type EmailDatabase } from "./kept.ts";
import { resendEmail, type SendEmail } from "./resend.ts";

export interface EmailEnv {
  KEEP_EMAILS?: string;
  RESEND_API_KEY?: string;
  DB: EmailDatabase;
}

export function emailFromEnv(
  env: EmailEnv,
  from: string,
  request: typeof fetch = fetch,
): SendEmail {
  if (env.KEEP_EMAILS === "true") return keptEmail(env.DB);
  const apiKey = env.RESEND_API_KEY;
  if (apiKey) return resendEmail({ apiKey, from }, request);
  return async () => {
    throw new Error("No email was sent: this server has neither RESEND_API_KEY nor KEEP_EMAILS.");
  };
}
