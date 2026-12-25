import { describe, expect, test } from "vitest";
import { z } from "zod";
import type { AiImage } from "../contracts/schemas.ts";
import type { AiModel } from "./model.ts";

export interface SentRequest {
  instructions: string;
  prompt: string;
  images: AiImage[];
}

export interface AiModelSetup {
  model: AiModel;
  answer: (output: unknown) => void;
  breakDown: () => void;
  sent: () => SentRequest[];
}

const itemsSchema = z.object({
  items: z.array(z.object({ name: z.string(), quantity: z.int().min(1) })),
});

const smartAdd = {
  schema: itemsSchema,
  instructions: "Turn the note into shopping list items.",
  prompt: "milk, a dozen eggs",
};

const boxPhoto: AiImage = { mimeType: "image/jpeg", data: "/9j/4AAQSkZJRg==" };

export function testAiModel(name: string, setup: () => AiModelSetup) {
  describe(name, () => {
    test("sends each photo with the prompt", async () => {
      const { model, answer, sent } = setup();
      answer({ name: "Losartana", strength: "50 mg" });
      const draft = await model.generate({
        schema: z.object({ name: z.string(), strength: z.string() }),
        instructions: "Read the medicine on the box.",
        prompt: "What medicine is this?",
        images: [boxPhoto],
      });
      expect(draft).toEqual({ name: "Losartana", strength: "50 mg" });
      expect(sent()).toEqual([
        {
          instructions: "Read the medicine on the box.",
          prompt: "What medicine is this?",
          images: [boxPhoto],
        },
      ]);
    });

    test("an answer that doesn't fit the schema is a failed request", async () => {
      const { model, answer } = setup();
      answer({ items: [{ name: "Milk", quantity: "one" }] });
      await expect(model.generate(smartAdd)).rejects.toMatchObject({ code: "ai_failed" });
    });
  });
}
