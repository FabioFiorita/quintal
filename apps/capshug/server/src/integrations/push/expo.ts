import type { PushMessage, PushOutcome, PushSender } from "./messages.ts";

export const expoPushUrl = "https://exp.host/--/api/v2/push/send";
export const expoMessagesPerRequest = 100;
export const expoTimeoutMs = 10_000;

interface ExpoTicket {
  status?: string;
  details?: { error?: string };
}

function expoMessage(message: PushMessage) {
  if (message.kind === "silent") {
    return { to: message.token, data: message.data, contentAvailable: true, priority: "normal" };
  }
  return {
    to: message.token,
    title: message.title,
    ...(message.body === null ? {} : { body: message.body }),
    data: message.data,
    priority: "high",
    interruptionLevel: message.level,
    sound:
      message.level === "critical" ? { critical: true, name: "default", volume: 1 } : "default",
    ...(message.category === null ? {} : { categoryId: message.category }),
  };
}

function outcomeOf(ticket: ExpoTicket | undefined): PushOutcome {
  if (ticket?.status === "ok") return "sent";
  return ticket?.details?.error === "DeviceNotRegistered" ? "rejected" : "failed";
}

async function sendBatch(
  request: typeof fetch,
  batch: readonly PushMessage[],
  timeoutMs: number,
): Promise<PushOutcome[]> {
  const failed = batch.map((): PushOutcome => "failed");
  try {
    const response = await request(expoPushUrl, {
      method: "POST",
      headers: { accept: "application/json", "content-type": "application/json" },
      body: JSON.stringify(batch.map(expoMessage)),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) {
      console.error("Expo refused a batch of pushes", response.status, await response.text());
      return failed;
    }
    const { data } = (await response.json()) as { data?: ExpoTicket[] };
    return batch.map((_message, index) => outcomeOf(data?.[index]));
  } catch (error) {
    console.error("Couldn't reach Expo to send pushes", error);
    return failed;
  }
}

export function expoPush(request: typeof fetch = fetch, timeoutMs = expoTimeoutMs): PushSender {
  return {
    async send(messages) {
      const batches = Array.from(
        { length: Math.ceil(messages.length / expoMessagesPerRequest) },
        (_, index) =>
          messages.slice(index * expoMessagesPerRequest, (index + 1) * expoMessagesPerRequest),
      );
      const outcomes = await Promise.all(
        batches.map((batch) => sendBatch(request, batch, timeoutMs)),
      );
      return outcomes.flat();
    },
  };
}
