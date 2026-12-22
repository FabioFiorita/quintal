import { chat, type AnyTextAdapter } from "@tanstack/ai";
import { createAnthropicChat } from "@tanstack/ai-anthropic";
import { z } from "zod";
import { AiError, ClaudeOutOfCredit } from "../models/error.pure.ts";
import type { AiModel, AiRequest } from "../models/model.ts";

const claudeModel = "claude-haiku-5-5";
const defaultMaxAnswerTokens = 16_000;

export interface AiTokens {
  input: number;
  output: number;
}

interface ClaudeOptions {
  onTokens?: (tokens: AiTokens) => void;
}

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

function outOfCredit(cause: unknown) {
  return cause instanceof Error && /credit balance is too low/i.test(cause.message);
}

function createTanStackModel(adapter: AnyTextAdapter, { onTokens }: ClaudeOptions): AiModel {
  return {
    async generate(request) {
      try {
        let finishReason: string | null = null;
        const output = await chat({
          adapter,
          reasoning: "off",
          promptCache: "none",
          modelOptions: { max_tokens: request.maxAnswerTokens ?? defaultMaxAnswerTokens },
          threadId: crypto.randomUUID(),
          systemPrompts: [request.instructions],
          messages: [userMessage(request)],
          middleware: [
            {
              onFinish: (_context, finished) => {
                finishReason = finished.finishReason;
                if (finished.usage) {
                  onTokens?.({
                    input: finished.usage.promptTokens,
                    output: finished.usage.completionTokens,
                  });
                }
              },
            },
          ],
          outputSchema: z.toJSONSchema(request.schema, { target: "draft-07", io: "input" }),
        });
        if (finishReason === "content_filter") {
          throw new Error("The model refused, so any text it returned is incomplete.");
        }
        return request.schema.parse(output);
      } catch (cause) {
        if (outOfCredit(cause)) throw new ClaudeOutOfCredit({ cause });
        throw new AiError("ai_failed", { cause });
      }
    },
  };
}

const modelWithoutKey: AiModel = {
  generate: () => Promise.reject(new AiError("ai_failed")),
};

export function createClaudeModel(
  apiKey: string | undefined,
  options: ClaudeOptions = {},
): AiModel {
  const key = apiKey?.trim();
  if (!key) return modelWithoutKey;
  return createTanStackModel(createAnthropicChat(claudeModel, key), options);
}
