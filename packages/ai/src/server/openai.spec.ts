import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { z } from "zod";
import { aiImageSchema } from "../contracts/schemas.ts";
import { createOpenAiModel } from "./tanstack.ts";
import { testAiModel, type SentRequest } from "../models/testing.ts";

const requestSchema = z.object({
  model: z.literal("gpt-6-luna"),
  store: z.literal(false),
  reasoning: z.object({ effort: z.literal("none") }),
  instructions: z.string(),
  input: z.array(
    z.object({
      role: z.literal("user"),
      content: z.array(
        z.union([
          z.object({ type: z.literal("input_text"), text: z.string() }),
          z.object({ type: z.literal("input_image"), image_url: z.string() }),
        ]),
      ),
    }),
  ),
  text: z.object({
    format: z.object({
      type: z.literal("json_schema"),
      strict: z.literal(true),
      schema: z.object({}).loose(),
    }),
  }),
  stream: z.literal(true),
});

function sentRequest(request: z.infer<typeof requestSchema>): SentRequest {
  const parts = request.input.flatMap((message) => message.content);
  return {
    instructions: request.instructions,
    prompt: parts.flatMap((part) => (part.type === "input_text" ? [part.text] : [])).join("\n"),
    images: parts.flatMap((part) => {
      if (part.type !== "input_image") return [];
      const [, mimeType, data] = /^data:([^;]+);base64,(.+)$/.exec(part.image_url) ?? [];
      return [aiImageSchema.parse({ mimeType, data })];
    }),
  };
}

function streamed(text: string) {
  const events = [
    { type: "response.output_text.delta", delta: text },
    { type: "response.completed", response: { id: "resp_test", status: "completed", output: [] } },
  ];
  return new Response(events.map((event) => `data: ${JSON.stringify(event)}\n\n`).join(""), {
    headers: { "content-type": "text/event-stream" },
  });
}

function fakeOpenAi() {
  const answers: Response[] = [];
  const sent: SentRequest[] = [];
  const configs: unknown[] = [];
  const keys: (string | null)[] = [];
  const fetch = vi.fn(async (url: string, init: RequestInit) => {
    expect(url).toBe("https://api.openai.com/v1/responses");
    keys.push(new Headers(init.headers).get("authorization"));
    const request = requestSchema.parse(JSON.parse(z.string().parse(init.body)));
    sent.push(sentRequest(request));
    configs.push(request.text.format.schema);
    return answers.shift() ?? new Response("{}", { status: 500 });
  });
  return { fetch, answers, sent, configs, keys };
}

let openai = fakeOpenAi();

beforeEach(() => {
  openai = fakeOpenAi();
  vi.stubGlobal("fetch", openai.fetch);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

testAiModel("the OpenAI Luna model", () => ({
  model: createOpenAiModel("openai-key"),
  answer: (output) => openai.answers.push(streamed(JSON.stringify(output))),
  breakDown: () =>
    openai.answers.push(
      new Response(JSON.stringify({ error: { code: 400, message: "Invalid request." } }), {
        status: 400,
      }),
    ),
  sent: () => openai.sent,
}));

describe("the OpenAI Luna model's key", () => {
  const request = { schema: z.object({ ok: z.boolean() }), instructions: "", prompt: "Hi" };

  test("goes to OpenAI in the request header", async () => {
    openai.answers.push(streamed('{"ok":true}'));
    expect(await createOpenAiModel(" openai-key ").generate(request)).toEqual({ ok: true });
    expect(openai.keys).toEqual(["Bearer openai-key"]);
  });

  test.each([undefined, "", "  "])(
    "a missing key (%j) fails each request without calling OpenAI",
    async (apiKey) => {
      const model = createOpenAiModel(apiKey);
      await expect(model.generate(request)).rejects.toMatchObject({ code: "ai_failed" });
      expect(openai.fetch).not.toHaveBeenCalled();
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

  test("reaches OpenAI with its shape but leaves bound checks to the caller", async () => {
    openai.answers.push(streamed(JSON.stringify(threeItems)));
    await createOpenAiModel("openai-key").generate(smartAddAnswer);
    const [config] = openai.configs;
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
      additionalProperties: false,
      type: "object",
      required: ["items"],
      properties: {
        items: {
          type: "array",
          items: {
            type: "object",
            required: ["name", "kind", "count", "amount"],
            properties: {
              name: { type: "string", description: "The item's name." },
              kind: { anyOf: [{ type: "string", enum: ["simple", "stepper"] }, { type: "null" }] },
              count: { anyOf: [{ type: "integer" }, { type: "null" }] },
              amount: { anyOf: [{ type: "number" }, { type: "null" }] },
            },
          },
        },
      },
    });
  });

  test("answers with each item the model read from the note", async () => {
    openai.answers.push(streamed(JSON.stringify(threeItems)));
    expect(await createOpenAiModel("openai-key").generate(smartAddAnswer)).toEqual(threeItems);
  });

  test.each([
    ["no items", { items: [] }],
    ["an empty name", { items: [{ ...item, name: "" }] }],
    ["a negative count", { items: [{ ...item, name: "Eggs", count: -5 }] }],
    ["a fractional count", { items: [{ ...item, name: "Eggs", count: 1.5 }] }],
    ["an amount past the limit", { items: [{ ...item, name: "Rent", amount: 1e12 }] }],
    ["51 items", { items: Array.from({ length: 51 }, () => ({ ...item, name: "Milk" })) }],
  ])("an answer with %s still fails the request", async (_, answer) => {
    openai.answers.push(streamed(JSON.stringify(answer)));
    await expect(createOpenAiModel("openai-key").generate(smartAddAnswer)).rejects.toMatchObject({
      code: "ai_failed",
    });
  });
});
