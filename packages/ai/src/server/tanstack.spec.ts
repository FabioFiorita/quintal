import type { ModelMessage } from "@tanstack/ai";
import { fakeText } from "@tanstack/ai/testing";
import { aiImageSchema } from "../contracts/schemas.ts";
import { createTanStackModel } from "./tanstack.ts";
import { testAiModel, type SentRequest } from "../models/testing.ts";

function sentRequest(systemPrompts: unknown[] | undefined, messages: ModelMessage[]): SentRequest {
  const content = messages.flatMap((message) =>
    Array.isArray(message.content) ? message.content : [],
  );
  return {
    instructions: systemPrompts?.join("\n") ?? "",
    prompt: content.flatMap((part) => (part.type === "text" ? [part.content] : [])).join("\n"),
    images: content.flatMap((part) =>
      part.type === "image" && part.source.type === "data"
        ? [aiImageSchema.parse({ mimeType: part.source.mimeType, data: part.source.value })]
        : [],
    ),
  };
}

testAiModel("the TanStack AI model", () => {
  const fake = fakeText({ input: ["text", "image"] });
  const sent: SentRequest[] = [];
  return {
    model: createTanStackModel(fake),
    answer: (output) =>
      fake.appendResponses([
        ({ request }) => {
          sent.push(sentRequest(request.systemPrompts, request.messages));
          return { text: JSON.stringify(output) };
        },
      ]),
    breakDown: () => fake.setResponses([{ error: "The vendor is down." }]),
    sent: () => sent,
  };
});
