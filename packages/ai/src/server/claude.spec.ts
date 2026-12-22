import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { z } from "zod";
import { aiImageSchema } from "../contracts/schemas.ts";
import { aiUsageThisMonth } from "./domain.ts";
import { memoryAiUsageStore } from "./local.ts";
import { generateForAccount } from "./model.ts";
import { createClaudeModel } from "./tanstack.ts";
import { testAiModel, type SentRequest } from "../models/testing.ts";

const requestSchema = z.strictObject({
  model: z.literal("claude-haiku-5-5"),
  max_tokens: z.number(),
  thinking: z.strictObject({ type: z.literal("disabled") }),
  system: z.array(z.strictObject({ type: z.literal("text"), text: z.string() })),
  messages: z.tuple([
    z.strictObject({
      role: z.literal("user"),
      content: z.array(
        z.union([
          z.strictObject({ type: z.literal("text"), text: z.string() }),
          z.strictObject({
            type: z.literal("image"),
            source: z.strictObject({
              type: z.literal("base64"),
              media_type: z.string(),
              data: z.string(),
            }),
          }),
        ]),
      ),
    }),
  ]),
  tools: z.tuple([]),
  output_config: z.strictObject({
    format: z.strictObject({ type: z.literal("json_schema"), schema: z.looseObject({}) }),
  }),
  stream: z.literal(true),
});

function sentRequest(request: z.infer<typeof requestSchema>): SentRequest {
  const parts = request.messages.flatMap((message) => message.content);
  return {
    instructions: request.system.map((block) => block.text).join("\n"),
    prompt: parts.flatMap((part) => (part.type === "text" ? [part.text] : [])).join("\n"),
    images: parts.flatMap((part) =>
      part.type === "image"
        ? [aiImageSchema.parse({ mimeType: part.source.media_type, data: part.source.data })]
        : [],
    ),
  };
}

function streamed(text: string, stopReason = "end_turn") {
  const events = [
    {
      type: "message_start",
      message: {
        id: "msg_test",
        type: "message",
        role: "assistant",
        model: "claude-haiku-5-5",
        content: [],
        stop_reason: null,
        stop_sequence: null,
        usage: { input_tokens: 1, output_tokens: 0 },
      },
    },
    { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } },
    { type: "content_block_delta", index: 0, delta: { type: "text_delta", text } },
    { type: "content_block_stop", index: 0 },
    {
      type: "message_delta",
      delta: { stop_reason: stopReason, stop_sequence: null },
      usage: { output_tokens: 1 },
    },
    { type: "message_stop" },
  ];
  return new Response(
    events.map((event) => `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`).join(""),
    { headers: { "content-type": "text/event-stream" } },
  );
}

function fakeClaude() {
  const answers: Response[] = [];
  const sent: SentRequest[] = [];
  const schemas: unknown[] = [];
  const keys: (string | null)[] = [];
  const maxTokens: number[] = [];
  const fetch = vi.fn(async (url: string, init: RequestInit) => {
    const { origin, pathname } = new URL(url);
    expect(`${origin}${pathname}`).toBe("https://api.anthropic.com/v1/messages");
    keys.push(new Headers(init.headers).get("x-api-key"));
    const request = requestSchema.parse(JSON.parse(z.string().parse(init.body)));
    sent.push(sentRequest(request));
    maxTokens.push(request.max_tokens);
    schemas.push(request.output_config.format.schema);
    return answers.shift() ?? new Response("{}", { status: 400 });
  });
  return { fetch, answers, sent, schemas, keys, maxTokens };
}

let claude = fakeClaude();

beforeEach(() => {
  claude = fakeClaude();
  vi.stubGlobal("fetch", claude.fetch);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

testAiModel("the Claude model", () => ({
  model: createClaudeModel("claude-key"),
  answer: (output) => claude.answers.push(streamed(JSON.stringify(output))),
  breakDown: () =>
    claude.answers.push(
      new Response(
        JSON.stringify({
          type: "error",
          error: { type: "invalid_request_error", message: "Invalid request." },
        }),
        { status: 400 },
      ),
    ),
  sent: () => claude.sent,
}));

const okRequest = { schema: z.object({ ok: z.boolean() }), instructions: "Answer.", prompt: "Hi" };

test("an answer may use 16,000 tokens unless the request sets its own maximum", async () => {
  claude.answers.push(streamed('{"ok":true}'), streamed('{"ok":true}'));
  const model = createClaudeModel("claude-key");
  await model.generate(okRequest);
  await model.generate({ ...okRequest, maxAnswerTokens: 2_000 });
  expect(claude.maxTokens).toEqual([16_000, 2_000]);
});

test("the tokens each request used can be read", async () => {
  claude.answers.push(streamed('{"ok":true}'));
  const onTokens = vi.fn();
  await createClaudeModel("claude-key", { onTokens }).generate(okRequest);
  expect(onTokens.mock.calls).toEqual([[{ input: 1, output: 1 }]]);
});

describe("the Claude model's key", () => {
  test("goes to Anthropic in the request header", async () => {
    claude.answers.push(streamed('{"ok":true}'));
    expect(await createClaudeModel(" claude-key ").generate(okRequest)).toEqual({ ok: true });
    expect(claude.keys).toEqual(["claude-key"]);
  });

  test.each([undefined, "", "  "])(
    "a missing key (%j) fails each request without calling Anthropic",
    async (apiKey) => {
      const model = createClaudeModel(apiKey);
      await expect(model.generate(okRequest)).rejects.toMatchObject({ code: "ai_failed" });
      expect(claude.fetch).not.toHaveBeenCalled();
    },
  );
});

test("an account without credit fails under its own name, after one request", async () => {
  claude.answers.push(
    Response.json(
      {
        type: "error",
        error: {
          type: "invalid_request_error",
          message:
            "Your credit balance is too low to access the Anthropic API. Please go to Plans & Billing to upgrade or purchase credits.",
        },
      },
      { status: 400, headers: { "x-should-retry": "false" } },
    ),
  );
  await expect(createClaudeModel("claude-key").generate(okRequest)).rejects.toMatchObject({
    name: "ClaudeOutOfCredit",
    code: "ai_failed",
  });
  expect(claude.fetch).toHaveBeenCalledOnce();
});

describe("an answer Claude didn't finish, sent with HTTP 200", () => {
  test.each([
    ["a refusal before any text", "", "refusal"],
    ["a refusal after text that fits the schema", '{"ok":true}', "refusal"],
    ["an answer cut off at the token limit", '{"ok":', "max_tokens"],
    ["text that isn't JSON", "Sure! Here it is.", "end_turn"],
  ])("%s fails the request and gives the monthly use back", async (_, text, stopReason) => {
    claude.answers.push(streamed(text, stopReason));
    const context = {
      model: createClaudeModel("claude-key"),
      usage: memoryAiUsageStore(),
      monthlyLimit: 1,
      now: () => "2026-12-18T12:00:00.000Z",
    };
    await expect(generateForAccount(context, "account-1", okRequest)).rejects.toMatchObject({
      code: "ai_failed",
    });
    expect(claude.fetch).toHaveBeenCalledOnce();
    expect(await aiUsageThisMonth(context, "account-1")).toMatchObject({ used: 0 });
  });

  test("a stream that ends before Claude says it stopped fails the request", async () => {
    claude.answers.push(
      new Response('event: ping\ndata: {"type":"ping"}\n\n', {
        headers: { "content-type": "text/event-stream" },
      }),
    );
    await expect(createClaudeModel("claude-key").generate(okRequest)).rejects.toMatchObject({
      code: "ai_failed",
    });
  });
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

  test("reaches Claude with its shape and none of the keywords Claude rejects", async () => {
    claude.answers.push(streamed(JSON.stringify(threeItems)));
    await createClaudeModel("claude-key").generate(smartAddAnswer);
    const [schema] = claude.schemas;
    const sentKeywords = JSON.stringify(schema);
    for (const rejected of [
      "maxItems",
      "minLength",
      "maxLength",
      "minimum",
      "maximum",
      "exclusiveMinimum",
      "exclusiveMaximum",
      "multipleOf",
      "oneOf",
      "not",
    ]) {
      expect(sentKeywords).not.toContain(`"${rejected}":`);
    }
    expect(schema).toMatchObject({
      additionalProperties: false,
      type: "object",
      required: ["items"],
      properties: {
        items: {
          type: "array",
          items: {
            additionalProperties: false,
            type: "object",
            required: ["name", "kind", "count", "amount"],
            properties: {
              name: { type: "string", description: expect.stringContaining("The item's name.") },
              kind: { anyOf: [{ type: "string", enum: ["simple", "stepper"] }, { type: "null" }] },
              count: { anyOf: [{ type: "integer" }, { type: "null" }] },
              amount: { anyOf: [{ type: "number" }, { type: "null" }] },
            },
          },
        },
      },
    });
  });

  test.each([
    ["no items", { items: [] }],
    ["a negative count", { items: [{ ...item, name: "Eggs", count: -5 }] }],
  ])("an answer with %s still fails the request", async (_, answer) => {
    claude.answers.push(streamed(JSON.stringify(answer)));
    await expect(createClaudeModel("claude-key").generate(smartAddAnswer)).rejects.toMatchObject({
      code: "ai_failed",
    });
  });
});
