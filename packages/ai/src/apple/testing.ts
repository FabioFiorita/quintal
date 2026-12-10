import { describe, expect, test } from "vitest";
import { z } from "zod";
import { testAiModel, type AiModelSetup } from "../models/testing.ts";
import type { AppleModel } from "./apple.ts";

export interface AppleModelSetup extends AiModelSetup {
  model: AppleModel;
  setAvailable: (available: boolean) => void;
}

const request = {
  schema: z.object({ name: z.string().nullable() }),
  instructions: "Read the medicine.",
  prompt: "Losartana 50 mg",
};

export function testAppleModel(name: string, setup: () => AppleModelSetup) {
  testAiModel(name, setup);

  describe(`${name} when Apple's model can't run`, () => {
    test("says whether it's available", async () => {
      const apple = setup();
      expect(await apple.model.isAvailable()).toBe(true);
      apple.setAvailable(false);
      expect(await apple.model.isAvailable()).toBe(false);
    });

    test("an unavailable model fails the request without sending it", async () => {
      const apple = setup();
      apple.setAvailable(false);
      apple.answer({ name: "Losartana" });
      await expect(apple.model.generate(request)).rejects.toMatchObject({ code: "ai_failed" });
      expect(apple.sent()).toEqual([]);
    });
  });
}
