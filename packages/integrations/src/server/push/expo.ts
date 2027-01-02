import { chunks } from "@quintal/api/server";
import {
  pushProblem,
  pushServiceUnreachable,
  unreachable,
  type PushMessage,
  type PushOutcome,
  type PushReceipt,
  type PushSender,
} from "./messages.ts";

export const expoPushUrl = "https://exp.host/--/api/v2/push/send";
export const expoReceiptsUrl = "https://exp.host/--/api/v2/push/getReceipts";
const expoMessagesPerRequest = 100;
const expoReceiptsPerRequest = 1000;
const expoTimeoutMs = 10_000;

interface ExpoResult {
  status?: unknown;
  details?: { error?: unknown; apns?: { reason?: unknown } };
}

interface ExpoTicket extends ExpoResult {
  id?: unknown;
}

const notRegistered = "DeviceNotRegistered";

function problemOf(result: ExpoResult | undefined) {
  return pushProblem(result?.details?.error, result?.details?.apns?.reason);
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
    interruptionLevel: message.level ?? "active",
    sound:
      message.level === "critical" ? { critical: true, name: "default", volume: 1 } : "default",
    ...(message.category === null ? {} : { categoryId: message.category }),
  };
}

function outcomeOf(ticket: ExpoTicket | undefined): PushOutcome {
  if (ticket?.status === "ok" && typeof ticket.id === "string") {
    return { status: "sent", ticket: ticket.id };
  }
  if (ticket?.details?.error === notRegistered) return { status: "rejected" };
  return { status: "failed", problem: problemOf(ticket) };
}

function receiptOf(receipt: ExpoResult): PushReceipt {
  if (receipt.status === "ok") return { status: "delivered" };
  if (receipt.details?.error === notRegistered) return { status: "rejected" };
  return { status: "failed", problem: problemOf(receipt) };
}

async function postRetryingRefusal(post: Post, body: unknown) {
  const response = await post(expoPushUrl, body);
  if (response.status !== 429 && response.status < 500) return response;
  await response.body?.cancel();
  return post(expoPushUrl, body);
}

async function sendBatch(post: Post, batch: readonly PushMessage[]): Promise<PushOutcome[]> {
  const failed = batch.map(unreachable);
  try {
    const response = await postRetryingRefusal(post, batch.map(expoMessage));
    if (!response.ok) {
      const { errors } = (await response.json().catch(() => ({}))) as {
        errors?: { code?: unknown }[];
      };
      console.error("Expo refused a batch of pushes", response.status, errors?.[0]?.code);
      return failed;
    }
    const { data } = (await response.json()) as { data?: ExpoTicket[] };
    return batch.map((_message, index) => outcomeOf(data?.[index]));
  } catch (error) {
    console.error("Couldn't reach Expo to send pushes", error);
    return failed;
  }
}

async function receiptBatch(post: Post, tickets: readonly string[]) {
  const response = await post(expoReceiptsUrl, { ids: tickets }).catch((error: unknown) => {
    throw Object.assign(new Error("Couldn't reach Expo to read push receipts", { cause: error }), {
      name: pushServiceUnreachable,
    });
  });
  if (!response.ok) {
    throw Object.assign(new Error(`Expo refused to read push receipts (${response.status})`), {
      name: pushServiceUnreachable,
    });
  }
  const { data } = (await response.json()) as { data?: Record<string, ExpoResult> };
  return tickets.flatMap((ticket): [string, PushReceipt][] => {
    const receipt = data?.[ticket];
    return receipt === undefined ? [] : [[ticket, receiptOf(receipt)]];
  });
}

type Post = (url: string, body: unknown) => Promise<Response>;

export function expoPush({
  request = fetch,
  timeoutMs = expoTimeoutMs,
  accessToken,
}: {
  request?: typeof fetch;
  timeoutMs?: number;
  accessToken?: string;
} = {}): PushSender {
  const token = accessToken?.trim();
  const post: Post = (url, body) =>
    request(url, {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json",
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });

  return {
    async send(messages) {
      const outcomes = await Promise.all(
        chunks(messages, expoMessagesPerRequest).map((batch) => sendBatch(post, batch)),
      );
      return outcomes.flat();
    },
    async receipts(tickets) {
      const read = await Promise.all(
        chunks(tickets, expoReceiptsPerRequest).map((batch) => receiptBatch(post, batch)),
      );
      return new Map(read.flat());
    },
  };
}
