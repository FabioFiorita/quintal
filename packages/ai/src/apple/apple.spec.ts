import { expect, test } from "vitest";
import { z } from "zod";
import { createAppleModel, type AppleModelNative, type AppleModelRequest } from "./apple.ts";
import { testAppleModel } from "./testing.ts";

/** Stands in for the Swift module: it answers with JSON, as GeneratedContent.jsonString does. */
function fakeSwift() {
  const phone = {
    availability: "available",
    answers: [] as unknown[],
    broken: false,
    sent: [] as AppleModelRequest[],
  };
  const native: AppleModelNative = {
    availability: async () => phone.availability,
    async respond(json) {
      if (phone.availability !== "available") throw new Error("Apple's model isn't available.");
      if (phone.broken) throw new Error("PrivateCloudComputeLanguageModel.Error.networkFailure");
      phone.sent.push(JSON.parse(json) as AppleModelRequest);
      return JSON.stringify(phone.answers.shift());
    },
  };
  return { phone, native };
}

testAppleModel("Apple's model through the Swift module", () => {
  const { phone, native } = fakeSwift();
  return {
    model: createAppleModel(native),
    answer: (output) => phone.answers.push(output),
    breakDown: () => {
      phone.broken = true;
    },
    setAvailable: (available) => {
      phone.availability = available ? "available" : "deviceNotEligible";
    },
    sent: () =>
      phone.sent.map(({ instructions, prompt, images }) => ({
        instructions,
        prompt,
        images: images.map(({ mimeType, data }) => ({
          mimeType: mimeType as "image/jpeg",
          data,
        })),
      })),
  };
});

test("sends Apple's model the schema to generate", async () => {
  const { phone, native } = fakeSwift();
  phone.answers.push({ name: "Losartana" });
  await createAppleModel(native).generate({
    schema: z.object({ name: z.string().nullable().describe("As written") }),
    instructions: "Read the medicine.",
    prompt: "Losartana 50 mg",
  });
  expect(phone.sent[0]?.schema).toEqual({
    type: "object",
    name: "Output",
    properties: [
      { name: "name", description: "As written", optional: true, schema: { type: "string" } },
    ],
  });
});

test("a phone without Apple's model, or whose module fails to answer, reads as unavailable", async () => {
  const request = { schema: z.object({}), instructions: "", prompt: "" };
  const missing = createAppleModel(null);
  expect(await missing.isAvailable()).toBe(false);
  await expect(missing.generate(request)).rejects.toMatchObject({ code: "ai_failed" });

  const broken = createAppleModel({
    availability: () => Promise.reject(new Error("No such module")),
    respond: () => Promise.reject(new Error("No such module")),
  });
  expect(await broken.isAvailable()).toBe(false);
});
