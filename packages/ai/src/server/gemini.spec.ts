import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { z } from "zod";
import { aiImageSchema } from "../contracts/schemas.ts";
import { createGeminiModel, geminiFlash } from "./tanstack.ts";
import { testAiModel, type SentRequest } from "../models/testing.ts";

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
  generationConfig: z.looseObject({ responseMimeType: z.literal("application/json") }),
});

function sentRequest(request: z.infer<typeof geminiRequestSchema>): SentRequest {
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
  const configs: unknown[] = [];
  const keys: (string | null)[] = [];
  const fetch = vi.fn(async (url: string, init: RequestInit) => {
    expect(url).toBe(streamUrl);
    keys.push(new Headers(init.headers).get("x-goog-api-key"));
    const request = geminiRequestSchema.parse(JSON.parse(z.string().parse(init.body)));
    sent.push(sentRequest(request));
    configs.push(request.generationConfig);
    return answers.shift() ?? new Response("{}", { status: 500 });
  });
  return { fetch, answers, sent, configs, keys };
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

describe("a schema with length and range bounds, like Tastik's Smart Add answer", () => {
  const smartAddAnswer = {
    schema: z.object({
      items: z
        .array(
          z.object({
            name: z.string().min(1).max(120).describe("The item's name."),
            kind: z.enum(["simple", "stepper"]).nullable(),
            count: z.int().min(0).max(999_999).nullable(),
            amount: z.number().min(-999_999_999).max(999_999_999).nullable(),
          }),
        )
        .min(1)
        .max(50),
    }),
    instructions: "Turn the note into shopping list items.",
    prompt: "Leite ninho, batata salsa, queijo ralado",
  };
  const item = { kind: null, count: null, amount: null };
  const threeItems = {
    items: [
      { ...item, name: "Leite ninho" },
      { ...item, name: "Batata salsa" },
      { ...item, name: "Queijo ralado" },
    ],
  };

  test("reaches Google with its shape but without the bounds Gemini can't serve", async () => {
    gemini.answers.push(streamed(JSON.stringify(threeItems)));
    await createGeminiModel("gemini-key").generate(smartAddAnswer);
    const [config] = gemini.configs;
    const sentKeywords = JSON.stringify(config);
    for (const bound of [
      "minItems",
      "maxItems",
      "minLength",
      "maxLength",
      "minimum",
      "maximum",
      "exclusiveMinimum",
      "exclusiveMaximum",
      "pattern",
      "multipleOf",
    ]) {
      expect(sentKeywords).not.toContain(`"${bound}"`);
    }
    expect(config).toMatchObject({
      responseSchema: {
        type: "OBJECT",
        required: ["items"],
        properties: {
          items: {
            type: "ARRAY",
            items: {
              type: "OBJECT",
              required: ["name", "kind", "count", "amount"],
              properties: {
                name: { type: "STRING", description: "The item's name." },
                kind: { type: "STRING", enum: ["simple", "stepper"], nullable: true },
                count: { type: "INTEGER", nullable: true },
                amount: { type: "NUMBER", nullable: true },
              },
            },
          },
        },
      },
    });
  });

  test("answers with each item the model read from the note", async () => {
    gemini.answers.push(streamed(JSON.stringify(threeItems)));
    expect(await createGeminiModel("gemini-key").generate(smartAddAnswer)).toEqual(threeItems);
  });

  test.each([
    ["no items", { items: [] }],
    ["an empty name", { items: [{ ...item, name: "" }] }],
    ["a negative count", { items: [{ ...item, name: "Eggs", count: -5 }] }],
    ["a fractional count", { items: [{ ...item, name: "Eggs", count: 1.5 }] }],
    ["an amount past the limit", { items: [{ ...item, name: "Rent", amount: 1e12 }] }],
    ["51 items", { items: Array.from({ length: 51 }, () => ({ ...item, name: "Milk" })) }],
  ])("an answer with %s still fails the request", async (_, answer) => {
    gemini.answers.push(streamed(JSON.stringify(answer)));
    await expect(createGeminiModel("gemini-key").generate(smartAddAnswer)).rejects.toMatchObject({
      code: "ai_failed",
    });
  });
});
