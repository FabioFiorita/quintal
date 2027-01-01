import {
  claimedLinkSchema,
  cloudErrorSchema,
  computerAccountSchema,
  linkStartedSchema,
  type CloudErrorCode,
  type ComputerNews,
} from "@porcelain/contracts";
import { z } from "zod";
import { DaemonError } from "../../errors.ts";

class CloudRefusal extends Error {
  readonly reason: CloudErrorCode;

  constructor(reason: CloudErrorCode) {
    super(`The account server refused: ${reason}`);
    this.reason = reason;
  }
}

export const isRefused = (error: unknown, reason: CloudErrorCode) =>
  error instanceof CloudRefusal && error.reason === reason;

export interface LentFile {
  name: string;
  type: string;
  file: Blob;
}

export type Cloud = ReturnType<typeof cloudAt>;

export function cloudAt(origin: string, request: typeof fetch = fetch) {
  async function call<Schema extends z.ZodType>(
    schema: Schema,
    method: string,
    path: string,
    {
      secret,
      body = null,
      headers = { "content-type": "application/json" },
      seconds = 10,
    }: {
      secret?: string;
      body?: BodyInit | null;
      headers?: Record<string, string>;
      seconds?: number;
    } = {},
  ): Promise<z.output<Schema>> {
    try {
      const answered = await request(`${origin}/api${path}`, {
        method,
        headers: {
          ...headers,
          ...(secret === undefined ? {} : { authorization: `Bearer ${secret}` }),
        },
        body,
        redirect: "error",
        signal: AbortSignal.timeout(seconds * 1000),
      });
      const written = answered.status === 204 ? undefined : await answered.json();
      if (!answered.ok) throw new CloudRefusal(cloudErrorSchema.parse(written).error);
      return schema.parse(written);
    } catch (error) {
      if (error instanceof CloudRefusal) throw error;
      throw new DaemonError("account_unreachable", origin);
    }
  }

  const none = z.undefined();

  return {
    startLink: (name: string) =>
      call(linkStartedSchema, "POST", "/links", { body: JSON.stringify({ name }) }),
    collectLink: (secret: string) => call(claimedLinkSchema, "POST", "/links/collect", { secret }),
    account: (secret: string) => call(computerAccountSchema, "GET", "/computer", { secret }),
    unlink: (secret: string) => call(none, "DELETE", "/computer", { secret }),
    tell: (secret: string, news: ComputerNews) =>
      call(none, "PUT", "/computer", {
        secret,
        body: JSON.stringify(news),
      }),
    lendFile: (secret: string, topicId: string, { name, type, file }: LentFile) =>
      call(none, "PUT", `/computer/topics/${topicId}/files?${new URLSearchParams({ name })}`, {
        secret,
        body: file,
        headers: { "content-type": type },
        seconds: 10 * 60,
      }),
  };
}
