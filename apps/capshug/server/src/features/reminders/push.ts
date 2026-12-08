import type { ServerErrorContext, ServerErrorReporting } from "@quintal/integrations/server";
import type {
  PushMessage,
  PushOutcome,
  PushProblem,
  PushSender,
} from "../../integrations/push/messages.ts";
import type { ReminderStore } from "./domain.ts";

export interface PushContext {
  reminders: Pick<ReminderStore, "activeDevices" | "disable">;
  push: PushSender;
  reporting: ServerErrorReporting;
}

export type ReceiptContext = Omit<PushContext, "reminders"> & {
  reminders: Pick<ReminderStore, "disable" | "unreadReceipts" | "receiptsRead">;
};

export const receiptDelayMs = 15 * 60_000;
export const receiptsKeptMs = 24 * 60 * 60_000;
export const receiptsPerRun = 1000;

function problemError({ code, provider }: PushProblem) {
  const error = Object.assign(new Error(), { name: code });
  if (provider !== null) error.cause = Object.assign(new Error(), { name: provider });
  return error;
}

export function reportPushProblems(
  reporting: ServerErrorReporting,
  problems: readonly PushProblem[],
  place: ServerErrorContext,
) {
  for (const problem of problems) reporting.report(problemError(problem), place);
}

export async function sendPushes(
  context: PushContext,
  messages: readonly { deviceId: string; message: PushMessage }[],
  now: string,
  place: ServerErrorContext,
): Promise<PushOutcome[]> {
  if (messages.length === 0) return [];
  const outcomes = await context.push.send(messages.map(({ message }) => message));
  const rejected = messages.flatMap(({ deviceId }, index) =>
    outcomes[index]?.status === "rejected" ? [deviceId] : [],
  );
  if (rejected.length > 0) await context.reminders.disable(rejected, now);
  reportPushProblems(
    context.reporting,
    outcomes.flatMap((outcome) => (outcome.status === "failed" ? [outcome.problem] : [])),
    place,
  );
  return outcomes;
}

export async function readReceipts(
  context: ReceiptContext,
  now: string,
  place: ServerErrorContext,
) {
  const at = Date.parse(now);
  const unread = await context.reminders.unreadReceipts(
    new Date(at - receiptsKeptMs).toISOString(),
    new Date(at - receiptDelayMs).toISOString(),
    receiptsPerRun,
  );
  if (unread.length === 0) return;
  const receipts = await context.push.receipts(unread.map(({ ticket }) => ticket));
  const read = unread.flatMap((delivery) => {
    const receipt = receipts.get(delivery.ticket);
    return receipt === undefined ? [] : [{ ...delivery, receipt }];
  });
  const rejected = read.flatMap(({ deviceId, receipt }) =>
    receipt.status === "rejected" ? [deviceId] : [],
  );
  if (rejected.length > 0) await context.reminders.disable([...new Set(rejected)], now);
  await context.reminders.receiptsRead(read);
  reportPushProblems(
    context.reporting,
    read.flatMap(({ receipt }) => (receipt.status === "failed" ? [receipt.problem] : [])),
    place,
  );
}

export async function clearReminders(
  context: PushContext,
  accountId: string,
  doseIds: string[],
  now: string,
  place: ServerErrorContext,
) {
  if (doseIds.length === 0) return;
  try {
    const devices = await context.reminders.activeDevices([accountId]);
    await sendPushes(
      context,
      devices.map((device) => ({
        deviceId: device.id,
        message: {
          kind: "silent",
          token: device.pushToken,
          data: { kind: "doses_resolved", doseIds },
        },
      })),
      now,
      place,
    );
  } catch (error) {
    console.error("Couldn't clear the reminders of resolved doses", accountId, error);
  }
}
