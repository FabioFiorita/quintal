import { AiError } from "../models/model.ts";
import { createLocalAiModel, type LocalAnswer } from "../server/local.ts";
import type { AppleModel } from "./apple.ts";

export interface LocalAppleModelOptions {
  readonly available?: boolean;
  readonly answer?: LocalAnswer;
}

/** Apple's model for development builds and checks: available or not, and answering on cue. */
export function createLocalAppleModel({ available = true, answer }: LocalAppleModelOptions = {}) {
  const local = createLocalAiModel(answer);
  let isAvailable = available;
  const model: AppleModel = {
    isAvailable: async () => isAvailable,
    async generate(request) {
      if (!isAvailable) throw new AiError("ai_failed");
      return local.model.generate(request);
    },
  };
  return {
    model,
    requests: local.requests,
    answer: local.answer,
    setAvailable(next: boolean) {
      isAvailable = next;
    },
    breakDown(broken = true) {
      local.unreachable = broken;
    },
  };
}

export type LocalAppleModel = ReturnType<typeof createLocalAppleModel>;
