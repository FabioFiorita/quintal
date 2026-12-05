import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { z } from "zod";
import { aiImageSchema } from "../contracts/schemas.ts";
import { createGeminiModel, geminiFlash } from "./tanstack.ts";
import { testAiModel, type SentRequest } from "./testing.ts";

const streamUrl = `https://generativelanguage.googleapis.com/v1beta/models/${geminiFlash}:streamGenerateContent?alt=sse`;

const geminiRequestSchema = z.object({
  systemInstruction: z.object({ parts: z.array(z.object({ text: z.string() })) }),
  contents: z.array(
    z.object({
      parts: z.array(
        z.union([
          z.object({ text: z.string() }),
          z.object({ inlineData: z.object({ mimeType: z.string(), data: z.string() }) }),
        ]),
      ),
    }),
  ),
  generationConfig: z.object({ responseMimeType: z.literal("application/json") }),
});

function sentRequest(body: unknown): SentRequest {
  const request = geminiRequestSchema.parse(body);
  const parts = request.contents.flatMap((content) => content.parts);
  return {
    instructions: request.systemInstruction.parts.map((part) => part.text).join("\n"),
    prompt: parts.flatMap((part) => ("text" in part ? [part.text] : [])).join("\n"),
    images: parts.flatMap((part) =>
      "inlineData" in part ? [aiImageSchema.parse(part.inlineData)] : [],
    ),
  };
}

function streamed(text: string) {
  const chunk = {
    candidates: [{ content: { role: "model", parts: [{ text }] }, finishReason: "STOP" }],
  };
  return new Response(`data: ${JSON.stringify(chunk)}\r\n\r\n`, {
    headers: { "content-type": "text/event-stream" },
  });
}

function fakeGemini() {
  const answers: Response[] = [];
  const sent: SentRequest[] = [];
  const keys: (string | null)[] = [];
  const fetch = vi.fn(async (url: string, init: RequestInit) => {
    expect(url).toBe(streamUrl);
    keys.push(new Headers(init.headers).get("x-goog-api-key"));
    sent.push(sentRequest(JSON.parse(z.string().parse(init.body))));
    return answers.shift() ?? new Response("{}", { status: 500 });
  });
  return { fetch, answers, sent, keys };
}

let gemini = fakeGemini();

beforeEach(() => {
  gemini = fakeGemini();
  vi.stubGlobal("fetch", gemini.fetch);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

testAiModel("the Gemini Flash model", () => ({
  model: createGeminiModel("gemini-key"),
  answer: (output) => gemini.answers.push(streamed(JSON.stringify(output))),
  breakDown: () =>
    gemini.answers.push(
      new Response(JSON.stringify({ error: { code: 503, message: "The model is overloaded." } }), {
        status: 503,
      }),
    ),
  sent: () => gemini.sent,
}));

describe("the Gemini Flash model's key", () => {
  const request = { schema: z.object({ ok: z.boolean() }), instructions: "", prompt: "Hi" };

  test("goes to Google in the request header", async () => {
    gemini.answers.push(streamed('{"ok":true}'));
    expect(await createGeminiModel(" gemini-key ").generate(request)).toEqual({ ok: true });
    expect(gemini.keys).toEqual(["gemini-key"]);
  });

  test.each([undefined, "", "  "])(
    "a missing key (%j) fails each request without calling Google",
    async (apiKey) => {
      const model = createGeminiModel(apiKey);
      await expect(model.generate(request)).rejects.toMatchObject({ code: "ai_failed" });
      expect(gemini.fetch).not.toHaveBeenCalled();
    },
  );
});
