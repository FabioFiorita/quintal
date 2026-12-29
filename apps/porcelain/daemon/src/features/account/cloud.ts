import {
  claimedLinkSchema,
  cloudErrorSchema,
  computerAccountSchema,
  linkStartedSchema,
  visitSchema,
  type CloudErrorCode,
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

export interface Clip {
  clip: string;
  key: string;
  type: string;
  video: ArrayBuffer;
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

  return {
    startLink: (name: string) =>
      call(linkStartedSchema, "POST", "/links", { body: JSON.stringify({ name }) }),
    collectLink: (secret: string) => call(claimedLinkSchema, "POST", "/links/collect", { secret }),
    account: (secret: string) => call(computerAccountSchema, "GET", "/computer", { secret }),
    unlink: (secret: string) => call(z.undefined(), "DELETE", "/computer", { secret }),
    enter: (secret: string, code: string) =>
      call(visitSchema, "POST", "/computer/visits", { secret, body: JSON.stringify({ code }) }),
    checkVisit: (secret: string, visitId: string) =>
      call(z.undefined(), "GET", `/computer/visits/${visitId}`, { secret }),
    keepClip: (secret: string, { clip, key, type, video }: Clip) =>
      call(z.undefined(), "PUT", `/computer/clips/${clip}`, {
        secret,
        body: video,
        headers: { "content-type": type, "clip-key": key },
        seconds: 120,
      }),
  };
}
