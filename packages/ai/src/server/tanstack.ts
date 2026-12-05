import { chat, type AnyTextAdapter } from "@tanstack/ai";
import { AiError } from "./domain.ts";
import type { AiModel, AiRequest } from "./model.ts";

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
        return await chat({
          adapter,
          threadId: crypto.randomUUID(),
          systemPrompts: [request.instructions],
          messages: [userMessage(request)],
          outputSchema: request.schema,
        });
      } catch (cause) {
        throw new AiError("ai_failed", { cause });
      }
    },
  };
}
