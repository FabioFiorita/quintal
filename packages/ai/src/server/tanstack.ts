import { chat, type AnyTextAdapter } from "@tanstack/ai";
import { createGeminiChat, type GeminiTextModel } from "@tanstack/ai-gemini";
import { z } from "zod";
import { AiError } from "../models/error.pure.ts";
import type { AiModel, AiRequest } from "../models/model.ts";
import { withoutBounds } from "./wire-schema.pure.ts";

export const geminiFlash = "gemini-3.8-flash" satisfies GeminiTextModel;

function userMessage(request: AiRequest<unknown>) {
  return {
    role: "user" as const,
    content: [
      { type: "text" as const, content: request.prompt },
      ...(request.images ?? []).map((image) => ({
        type: "image" as const,
        source: { type: "data" as const, value: image.data, mimeType: image.mimeType },
      })),
    ],
  };
}

export function createTanStackModel(adapter: AnyTextAdapter): AiModel {
  return {
    async generate(request) {
      try {
        const output = await chat({
          adapter,
          threadId: crypto.randomUUID(),
          systemPrompts: [request.instructions],
          messages: [userMessage(request)],
          outputSchema: withoutBounds(
            z.toJSONSchema(request.schema, { target: "draft-07", io: "input" }),
          ),
        });
        return request.schema.parse(output);
      } catch (cause) {
        throw new AiError("ai_failed", { cause });
      }
    },
  };
}

const modelWithoutKey: AiModel = {
  generate: () => Promise.reject(new AiError("ai_failed")),
};

export function createGeminiModel(apiKey: string | undefined): AiModel {
  const key = apiKey?.trim();
  if (!key) return modelWithoutKey;
  return createTanStackModel(createGeminiChat(geminiFlash, key));
}
