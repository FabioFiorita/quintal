import { describe, expect, test } from "vitest";
import { z } from "zod";
import type { AiImage } from "../contracts/schemas.ts";
import type { AiUsageStore } from "./domain.ts";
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
    test("answers with what the caller's schema reads from the model's output", async () => {
      const { model, answer } = setup();
      answer({
        items: [
          { name: "Milk", quantity: 1, aisle: "dairy" },
          { name: "Eggs", quantity: 12 },
        ],
      });
      expect(await model.generate(smartAdd)).toEqual({
        items: [
          { name: "Milk", quantity: 1 },
          { name: "Eggs", quantity: 12 },
        ],
      });
    });

    test("sends the instructions, the prompt and no images for a typed request", async () => {
      const { model, answer, sent } = setup();
      answer({ items: [] });
      await model.generate(smartAdd);
      expect(sent()).toEqual([
        { instructions: smartAdd.instructions, prompt: smartAdd.prompt, images: [] },
      ]);
    });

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

    test("a model that can't be reached is a failed request", async () => {
      const { model, breakDown } = setup();
      breakDown();
      await expect(model.generate(smartAdd)).rejects.toMatchObject({ code: "ai_failed" });
    });
  });
}

export function testAiUsageStore(name: string, setup: () => Promise<AiUsageStore>) {
  describe(name, () => {
    test("counts claims up to the limit and refuses the next one", async () => {
      const usage = await setup();
      expect(await usage.used("account-1", "2026-12")).toBe(0);
      expect(await usage.claim("account-1", "2026-12", 2)).toBe(true);
      expect(await usage.claim("account-1", "2026-12", 2)).toBe(true);
      expect(await usage.claim("account-1", "2026-12", 2)).toBe(false);
      expect(await usage.used("account-1", "2026-12")).toBe(2);
    });

    test("keeps each account and each month apart", async () => {
      const usage = await setup();
      expect(await usage.claim("account-1", "2026-12", 1)).toBe(true);
      expect(await usage.claim("account-2", "2026-12", 1)).toBe(true);
      expect(await usage.claim("account-1", "2027-01", 1)).toBe(true);
      expect(await usage.claim("account-1", "2026-12", 1)).toBe(false);
      expect(await usage.used("account-2", "2026-12")).toBe(1);
      expect(await usage.used("account-1", "2027-01")).toBe(1);
    });

    test("a raised limit lets the account claim again", async () => {
      const usage = await setup();
      expect(await usage.claim("account-1", "2026-12", 1)).toBe(true);
      expect(await usage.claim("account-1", "2026-12", 1)).toBe(false);
      expect(await usage.claim("account-1", "2026-12", 2)).toBe(true);
      expect(await usage.used("account-1", "2026-12")).toBe(2);
    });

    test("a release gives one claim back and never goes below zero", async () => {
      const usage = await setup();
      await usage.release("account-1", "2026-12");
      expect(await usage.used("account-1", "2026-12")).toBe(0);
      await usage.claim("account-1", "2026-12", 1);
      await usage.release("account-1", "2026-12");
      await usage.release("account-1", "2026-12");
      expect(await usage.used("account-1", "2026-12")).toBe(0);
      expect(await usage.claim("account-1", "2026-12", 1)).toBe(true);
    });

    test("claims made at the same time never pass the limit", async () => {
      const usage = await setup();
      const claims = await Promise.all(
        Array.from({ length: 8 }, () => usage.claim("account-1", "2026-12", 3)),
      );
      expect(claims.filter(Boolean)).toHaveLength(3);
      expect(await usage.used("account-1", "2026-12")).toBe(3);
    });
  });
}
