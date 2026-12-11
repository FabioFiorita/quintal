import { expect, test } from "vitest";
import { z } from "zod";
import { aiErrorSchema, type AiErrorBody } from "../contracts/schemas.ts";
import { AiError } from "../models/error.pure.ts";
import { aiErrorBody, aiErrorStatus, AiLimitReached, aiUsageThisMonth } from "./domain.ts";
import { createLocalAiModel, memoryAiUsageStore } from "./local.ts";
import { generateForAccount, type AiContext } from "./model.ts";

const request = {
  schema: z.object({ name: z.string() }),
  instructions: "Read the medicine.",
  prompt: "Losartana 50 mg",
};

function setup(monthlyLimit = 2, now = "2026-12-04T15:30:00.000Z") {
  const local = createLocalAiModel(() => ({ name: "Losartana" }));
  const clock = { now };
  const context: AiContext = {
    model: local.model,
    usage: memoryAiUsageStore(),
    monthlyLimit,
    now: () => clock.now,
  };
  return { local, clock, context };
}

test("each server request counts once against the account's monthly limit", async () => {
  const { context } = setup();
  expect(await generateForAccount(context, "account-1", request)).toEqual({ name: "Losartana" });
  expect(await aiUsageThisMonth(context, "account-1")).toEqual({
    used: 1,
    limit: 2,
    resetsAt: "2027-01-01T00:00:00.000Z",
  });
});

test("past the limit the request fails with ai_limit_reached and the reset date", async () => {
  const { local, context } = setup();
  await generateForAccount(context, "account-1", request);
  await generateForAccount(context, "account-1", request);
  const refused = generateForAccount(context, "account-1", request);
  await expect(refused).rejects.toMatchObject({
    code: "ai_limit_reached",
    resetsAt: "2027-01-01T00:00:00.000Z",
  });
  expect(local.requests).toHaveLength(2);
  expect(await generateForAccount(context, "account-2", request)).toEqual({ name: "Losartana" });
});

test("the allowance starts over at the start of each month in UTC", async () => {
  const { clock, context } = setup(1, "2026-12-31T23:59:59.999Z");
  await generateForAccount(context, "account-1", request);
  await expect(generateForAccount(context, "account-1", request)).rejects.toMatchObject({
    resetsAt: "2027-01-01T00:00:00.000Z",
  });
  clock.now = "2027-01-01T00:00:00.000Z";
  expect(await generateForAccount(context, "account-1", request)).toEqual({ name: "Losartana" });
  expect(await aiUsageThisMonth(context, "account-1")).toEqual({
    used: 1,
    limit: 1,
    resetsAt: "2027-02-01T00:00:00.000Z",
  });
});

test("a request the model fails doesn't count against the limit", async () => {
  const { local, context } = setup(1);
  local.unreachable = true;
  await expect(generateForAccount(context, "account-1", request)).rejects.toMatchObject({
    code: "ai_failed",
  });
  expect(await aiUsageThisMonth(context, "account-1")).toMatchObject({ used: 0 });
  local.unreachable = false;
  expect(await generateForAccount(context, "account-1", request)).toEqual({ name: "Losartana" });
});

test("a limit of zero turns server requests off", async () => {
  const { local, context } = setup(0);
  await expect(generateForAccount(context, "account-1", request)).rejects.toMatchObject({
    code: "ai_limit_reached",
  });
  expect(local.requests).toEqual([]);
});

test("each AI error answers with its status and a body that passes the contract", () => {
  const limitReached = new AiLimitReached("2027-01-01T00:00:00.000Z");
  const failed = new AiError("ai_failed");
  expect([limitReached, failed].map((error) => aiErrorStatus[error.code])).toEqual([429, 503]);
  const bodies: AiErrorBody[] = [aiErrorBody(limitReached), aiErrorBody(failed)];
  expect(bodies.map((body) => aiErrorSchema.parse(body))).toEqual([
    { error: "ai_limit_reached", resetsAt: "2027-01-01T00:00:00.000Z" },
    { error: "ai_failed" },
  ]);
});
