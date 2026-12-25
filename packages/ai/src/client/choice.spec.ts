import { memoryStorage } from "@quintal/api/client/local";
import { describe, expect, test } from "vitest";
import { aiChoiceOnDevice, aiChoiceStorageKey, askBeforeAi } from "./choice.ts";

describe("the AI choice on a device", () => {
  test.each([
    ["consented", true],
    ["consented", false],
  ])(
    "a choice saved before the current permission (%s) keeps AI on or off (%s) but asks again",
    async (consentField, enabled) => {
      const storage = memoryStorage({
        [aiChoiceStorageKey]: JSON.stringify({ enabled, [consentField]: enabled }),
      });
      await expect(aiChoiceOnDevice(storage).saved()).resolves.toEqual({
        enabled,
        consented: false,
      });
    },
  );

  test("remembers that sending to the AI provider was allowed, across launches", async () => {
    const storage = memoryStorage();
    await aiChoiceOnDevice(storage).allow();
    await expect(aiChoiceOnDevice(storage).saved()).resolves.toEqual({
      enabled: true,
      consented: true,
    });
  });

  test("turning AI features off forgets the permission, so turning them on asks again", async () => {
    const storage = memoryStorage();
    const choice = aiChoiceOnDevice(storage);
    await choice.allow();
    await choice.setEnabled(false);
    await expect(aiChoiceOnDevice(storage).saved()).resolves.toEqual({
      enabled: false,
      consented: false,
    });
    await choice.setEnabled(true);
    await expect(aiChoiceOnDevice(storage).saved()).resolves.toEqual({
      enabled: true,
      consented: false,
    });
  });
});

describe("asking before AI features send anything", () => {
  test("asks the first time and goes ahead once allowed, without asking again", async () => {
    const choice = aiChoiceOnDevice(memoryStorage());
    const asked: string[] = [];
    const ask = async () => {
      asked.push("asked");
      return true;
    };
    await expect(askBeforeAi(choice, ask)).resolves.toBeDefined();
    await expect(askBeforeAi(choice, ask)).resolves.toBeDefined();
    expect(asked).toEqual(["asked"]);
  });

  test("stops when the person says not now, and asks again next time", async () => {
    const choice = aiChoiceOnDevice(memoryStorage());
    let asked = 0;
    const notNow = async () => {
      asked += 1;
      return false;
    };
    await expect(askBeforeAi(choice, notNow)).resolves.toBeUndefined();
    await expect(askBeforeAi(choice, notNow)).resolves.toBeUndefined();
    expect(asked).toBe(2);
    expect(choice.current()).toEqual({ enabled: true, consented: false });
  });

  test("never asks or goes ahead while AI features are off", async () => {
    const choice = aiChoiceOnDevice(memoryStorage());
    await choice.setEnabled(false);
    let asked = 0;
    await expect(
      askBeforeAi(choice, async () => {
        asked += 1;
        return true;
      }),
    ).resolves.toBeUndefined();
    expect(asked).toBe(0);
  });
});
