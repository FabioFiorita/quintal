import { expect, test } from "vitest";
import { z } from "zod";
import { createLocalAiModel } from "./local.ts";
import { testAiModel } from "../models/testing.ts";

testAiModel("the local model", () => {
  const local = createLocalAiModel();
  return {
    model: local.model,
    answer: (output) => local.answer(output),
    breakDown: () => {
      local.unreachable = true;
    },
    sent: () =>
      local.requests.map(({ instructions, prompt, images }) => ({
        instructions,
        prompt,
        images: [...(images ?? [])],
      })),
  };
});

const draftSchema = z.object({ name: z.string() });
const request = { schema: draftSchema, instructions: "Read the box.", prompt: "Losartana 50 mg" };

test("the local model answers from its default once the queued answers run out", async () => {
  const local = createLocalAiModel(({ prompt }) => ({ name: prompt.split(" ")[0] }));
  local.answer({ name: "Queued" });
  expect(await local.model.generate(request)).toEqual({ name: "Queued" });
  expect(await local.model.generate(request)).toEqual({ name: "Losartana" });
});

test("the local model with nothing to answer fails like a real one", async () => {
  const local = createLocalAiModel();
  await expect(local.model.generate(request)).rejects.toMatchObject({ code: "ai_failed" });
});

test("a reset local model forgets its answers, requests and outage", async () => {
  const local = createLocalAiModel();
  local.answer({ name: "Stale" });
  local.unreachable = true;
  await expect(local.model.generate(request)).rejects.toMatchObject({ code: "ai_failed" });
  local.reset();
  expect(local.requests).toEqual([]);
  await expect(local.model.generate(request)).rejects.toMatchObject({ code: "ai_failed" });
  local.answer({ name: "Fresh" });
  expect(await local.model.generate(request)).toEqual({ name: "Fresh" });
});
