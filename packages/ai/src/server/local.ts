import { AiError } from "../models/error.pure.ts";
import type { AiModel, AiRequest } from "../models/model.ts";
import type { AiUsageStore } from "./domain.ts";

export type LocalAnswer = (request: AiRequest<unknown>) => unknown;

export function createLocalAiModel(answerByDefault?: LocalAnswer) {
  const local = {
    requests: [] as AiRequest<unknown>[],
    answers: [] as unknown[],
    unreachable: false,
    model: {
      async generate(request) {
        local.requests.push(request);
        if (local.unreachable) throw new AiError("ai_failed");
        const queued = local.answers.length > 0;
        if (!queued && !answerByDefault) throw new AiError("ai_failed");
        const output = queued ? local.answers.shift() : answerByDefault?.(request);
        const parsed = request.schema.safeParse(output);
        if (!parsed.success) throw new AiError("ai_failed", { cause: parsed.error });
        return parsed.data;
      },
    } satisfies AiModel,
    answer: (...outputs: unknown[]) => {
      local.answers.push(...outputs);
    },
    reset: () => {
      local.requests.length = 0;
      local.answers.length = 0;
      local.unreachable = false;
    },
  };
  return local;
}

export type LocalAiModel = ReturnType<typeof createLocalAiModel>;

export function memoryAiUsageStore(): AiUsageStore {
  const counts = new Map<string, number>();
  const key = (accountId: string, month: string) => JSON.stringify([accountId, month]);
  return {
    async claim(accountId, month, limit, requests = 1) {
      const used = counts.get(key(accountId, month)) ?? 0;
      if (used + requests > limit) return false;
      counts.set(key(accountId, month), used + requests);
      return true;
    },
    async release(accountId, month) {
      const used = counts.get(key(accountId, month)) ?? 0;
      if (used > 0) counts.set(key(accountId, month), used - 1);
    },
    async used(accountId, month) {
      return counts.get(key(accountId, month)) ?? 0;
    },
  };
}
