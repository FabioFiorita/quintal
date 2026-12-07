import type { PushMessage, PushSender } from "../../integrations/push/messages.ts";
import type { ReminderStore } from "./domain.ts";

export interface PushContext {
  reminders: Pick<ReminderStore, "activeDevices" | "disable">;
  push: PushSender;
}

export async function sendPushes(
  context: PushContext,
  messages: readonly { deviceId: string; message: PushMessage }[],
  now: string,
) {
  if (messages.length === 0) return [];
  const outcomes = await context.push.send(messages.map(({ message }) => message));
  const rejected = messages.flatMap(({ deviceId }, index) =>
    outcomes[index] === "rejected" ? [deviceId] : [],
  );
  if (rejected.length > 0) await context.reminders.disable(rejected, now);
  return outcomes;
}

export async function clearReminders(
  context: PushContext,
  accountId: string,
  doseIds: string[],
  now: string,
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
    );
  } catch (error) {
    console.error("Couldn't clear the reminders of resolved doses", accountId, error);
  }
}
