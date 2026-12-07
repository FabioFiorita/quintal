import {
  pushProblem,
  pushServiceUnreachable,
  unreachable,
  type PushMessage,
  type PushOutcome,
  type PushProblem,
  type PushReceipt,
  type PushSender,
} from "./messages.ts";

export function createLocalPush() {
  const local = {
    sent: [] as PushMessage[],
    rejected: new Set<string>(),
    refused: new Map<string, PushProblem>(),
    later: new Map<string, PushReceipt>(),
    tickets: new Map<string, string>(),
    unreachable: false,
    push: {
      async send(messages): Promise<PushOutcome[]> {
        if (local.unreachable) return messages.map(unreachable);
        return messages.map((message): PushOutcome => {
          if (local.rejected.has(message.token)) return { status: "rejected" };
          const problem = local.refused.get(message.token);
          if (problem !== undefined) return { status: "failed", problem };
          local.sent.push(message);
          const ticket = crypto.randomUUID();
          local.tickets.set(ticket, message.token);
          return { status: "sent", ticket };
        });
      },
      async receipts(tickets): Promise<Map<string, PushReceipt>> {
        if (local.unreachable) {
          throw Object.assign(new Error("The local push service is down"), {
            name: pushServiceUnreachable,
          });
        }
        return new Map(
          tickets.flatMap((ticket): [string, PushReceipt][] => {
            const token = local.tickets.get(ticket);
            if (token === undefined) return [];
            return [[ticket, local.later.get(token) ?? { status: "delivered" }]];
          }),
        );
      },
    } satisfies PushSender,
    reject(token: string) {
      local.rejected.add(token);
    },
    refuse(token: string, code: string, provider: string | null = null) {
      local.refused.set(token, pushProblem(code, provider));
    },
    rejectLater(token: string) {
      local.later.set(token, { status: "rejected" });
    },
    refuseLater(token: string, code: string, provider: string | null = null) {
      local.later.set(token, { status: "failed", problem: pushProblem(code, provider) });
    },
    reset() {
      local.sent.length = 0;
      local.rejected.clear();
      local.refused.clear();
      local.later.clear();
      local.tickets.clear();
      local.unreachable = false;
    },
  };
  return local;
}

export type LocalPush = ReturnType<typeof createLocalPush>;
