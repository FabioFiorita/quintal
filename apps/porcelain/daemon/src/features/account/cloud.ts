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

export type Cloud = ReturnType<typeof cloudAt>;

export function cloudAt(origin: string, request: typeof fetch = fetch) {
  async function call<Schema extends z.ZodType>(
    schema: Schema,
    method: string,
    path: string,
    { secret, body }: { secret?: string; body?: unknown } = {},
  ): Promise<z.output<Schema>> {
    try {
      const answered = await request(`${origin}/api${path}`, {
        method,
        headers: {
          "content-type": "application/json",
          ...(secret === undefined ? {} : { authorization: `Bearer ${secret}` }),
        },
        body: body === undefined ? null : JSON.stringify(body),
        redirect: "error",
        signal: AbortSignal.timeout(10_000),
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
    startLink: (name: string) => call(linkStartedSchema, "POST", "/links", { body: { name } }),
    collectLink: (secret: string) => call(claimedLinkSchema, "POST", "/links/collect", { secret }),
    account: (secret: string) => call(computerAccountSchema, "GET", "/computer", { secret }),
    unlink: (secret: string) => call(z.undefined(), "DELETE", "/computer", { secret }),
    enter: (secret: string, code: string) =>
      call(visitSchema, "POST", "/computer/visits", { secret, body: { code } }),
    checkVisit: (secret: string, visitId: string) =>
      call(z.undefined(), "GET", `/computer/visits/${visitId}`, { secret }),
  };
}
