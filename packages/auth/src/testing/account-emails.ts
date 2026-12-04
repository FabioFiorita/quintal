import type { AccountEmail } from "../server/email.ts";

export function testAccountEmails(onEmail?: (message: AccountEmail) => void) {
  const sent: AccountEmail[] = [];
  return {
    send: async (message: AccountEmail) => {
      sent.push(message);
      onEmail?.(message);
    },
    last: (email: string, kind: AccountEmail["kind"]) =>
      sent.findLast((message) => message.email === email && message.kind === kind),
    clear() {
      sent.length = 0;
    },
  };
}
