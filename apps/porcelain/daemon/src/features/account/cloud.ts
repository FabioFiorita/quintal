import {
  claimedLinkSchema,
  cloudErrorSchema,
  computerAccountSchema,
  keptReviewsSchema,
  linkStartedSchema,
  topicPartsSchema,
  type CloudErrorCode,
  type KeepTopic,
  type Project,
  type ProjectSamples,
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

export interface KeptFile {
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
  const json = (secret: string, value: unknown) => ({
    secret,
    body: JSON.stringify(value),
    seconds: 30,
  });

  return {
    startLink: (name: string) =>
      call(linkStartedSchema, "POST", "/links", { body: JSON.stringify({ name }) }),
    collectLink: (secret: string) => call(claimedLinkSchema, "POST", "/links/collect", { secret }),
    account: (secret: string) => call(computerAccountSchema, "GET", "/computer", { secret }),
    unlink: (secret: string) => call(none, "DELETE", "/computer", { secret }),
    introduce: (secret: string, machineId: string) =>
      call(none, "PUT", "/computer", json(secret, { machineId })),
    reviews: (secret: string) => call(keptReviewsSchema, "GET", "/computer/reviews", { secret }),
    parts: (secret: string, topicId: string) =>
      call(topicPartsSchema, "GET", `/computer/topics/${topicId}/parts`, { secret }),
    keepProject: (secret: string, project: Project) =>
      call(none, "PUT", "/computer/projects", json(secret, project)),
    removeProject: (secret: string, projectId: string) =>
      call(none, "DELETE", `/computer/projects/${projectId}`, { secret, seconds: 30 }),
    keepSamples: (secret: string, projectId: string, look: ProjectSamples) =>
      call(none, "PUT", `/computer/projects/${projectId}/samples`, json(secret, look)),
    keepTopic: (secret: string, kept: KeepTopic) =>
      call(none, "PUT", "/computer/topics", json(secret, kept)),
    removeTopic: (secret: string, topicId: string) =>
      call(none, "DELETE", `/computer/topics/${topicId}`, { secret }),
    keepFile: (secret: string, topicId: string, { name, type, file }: KeptFile) =>
      call(none, "PUT", `/computer/topics/${topicId}/files?${new URLSearchParams({ name })}`, {
        secret,
        body: file,
        headers: { "content-type": type },
        seconds: 10 * 60,
      }),
    removeFiles: (secret: string, topicId: string, names: readonly string[]) =>
      call(none, "POST", `/computer/topics/${topicId}/files/remove`, json(secret, { names })),
  };
}
