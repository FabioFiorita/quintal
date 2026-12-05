import type { PushMessage, PushSender } from "./messages.ts";

export function createLocalPush() {
  const local = {
    sent: [] as PushMessage[],
    rejected: new Set<string>(),
    unreachable: false,
    push: {
      async send(messages) {
        if (local.unreachable) return messages.map(() => "failed");
        return messages.map((message) => {
          if (local.rejected.has(message.token)) return "rejected";
          local.sent.push(message);
          return "sent";
        });
      },
    } satisfies PushSender,
    reject(token: string) {
      local.rejected.add(token);
    },
    reset() {
      local.sent.length = 0;
      local.rejected.clear();
      local.unreachable = false;
    },
  };
  return local;
}

export type LocalPush = ReturnType<typeof createLocalPush>;
