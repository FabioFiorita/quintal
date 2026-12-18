import { describe, expect, test } from "vitest";
import {
  aiChoiceOnDevice,
  aiChoiceStorageKey,
  askBeforeAi,
  type AiChoiceStorage,
} from "./choice.ts";

function syncStorage() {
  const saved = new Map<string, string>();
  const storage: AiChoiceStorage = {
    getItem: (key) => saved.get(key) ?? null,
    setItem: (key, value) => {
      saved.set(key, value);
    },
  };
  return { storage, saved };
}

function laterStorage() {
  const saved = new Map<string, string>();
  const storage: AiChoiceStorage = {
    getItem: async (key) => saved.get(key) ?? null,
    setItem: async (key, value) => {
      saved.set(key, value);
    },
  };
  return { storage, saved };
}

describe.each([
  ["storage that answers at once, like the browser's", syncStorage],
  ["storage that answers later, like the phone's", laterStorage],
])("the AI choice on a device, with %s", (_, made) => {
  test("starts with AI features on and nothing allowed yet", async () => {
    const { storage } = made();
    await expect(aiChoiceOnDevice(storage).load()).resolves.toEqual({
      enabled: true,
      consented: false,
    });
  });

  test.each([
    ["consented", true],
    ["consented", false],
    ["openaiConsent", true],
    ["openaiConsent", false],
  ])(
    "a choice saved for an earlier provider (%s) keeps AI on or off (%s) but asks again before Claude",
    async (consentField, enabled) => {
      const { storage, saved } = made();
      saved.set(aiChoiceStorageKey, JSON.stringify({ enabled, [consentField]: enabled }));
      await expect(aiChoiceOnDevice(storage).load()).resolves.toEqual({
        enabled,
        consented: false,
      });
    },
  );

  test("remembers that sending to the AI provider was allowed, across launches", async () => {
    const { storage } = made();
    await aiChoiceOnDevice(storage).allow();
    await expect(aiChoiceOnDevice(storage).load()).resolves.toEqual({
      enabled: true,
      consented: true,
    });
  });

  test("turning AI features off forgets the permission, so turning them on asks again", async () => {
    const { storage } = made();
    const choice = aiChoiceOnDevice(storage);
    await choice.allow();
    await choice.setEnabled(false);
    await expect(aiChoiceOnDevice(storage).load()).resolves.toEqual({
      enabled: false,
      consented: false,
    });
    await choice.setEnabled(true);
    await expect(aiChoiceOnDevice(storage).load()).resolves.toEqual({
      enabled: true,
      consented: false,
    });
  });

  test("tells every screen showing it when it changes", async () => {
    const { storage } = made();
    const choice = aiChoiceOnDevice(storage);
    const seen: unknown[] = [];
    const stop = choice.subscribe(() => seen.push(choice.current()));
    await choice.load();
    await choice.setEnabled(false);
    stop();
    await choice.setEnabled(true);
    expect(seen).toEqual([
      { enabled: true, consented: false },
      { enabled: false, consented: false },
    ]);
  });
});

describe("asking before AI features send anything", () => {
  test("asks the first time and goes ahead once allowed, without asking again", async () => {
    const choice = aiChoiceOnDevice(syncStorage().storage);
    const asked: string[] = [];
    const ask = async () => {
      asked.push("asked");
      return true;
    };
    await expect(askBeforeAi(choice, ask)).resolves.toBe(true);
    await expect(askBeforeAi(choice, ask)).resolves.toBe(true);
    expect(asked).toEqual(["asked"]);
  });

  test("stops when the person says not now, and asks again next time", async () => {
    const choice = aiChoiceOnDevice(syncStorage().storage);
    let asked = 0;
    const notNow = async () => {
      asked += 1;
      return false;
    };
    await expect(askBeforeAi(choice, notNow)).resolves.toBe(false);
    await expect(askBeforeAi(choice, notNow)).resolves.toBe(false);
    expect(asked).toBe(2);
    expect(choice.current()).toEqual({ enabled: true, consented: false });
  });

  test("never asks or goes ahead while AI features are off", async () => {
    const choice = aiChoiceOnDevice(syncStorage().storage);
    await choice.setEnabled(false);
    let asked = 0;
    await expect(
      askBeforeAi(choice, async () => {
        asked += 1;
        return true;
      }),
    ).resolves.toBe(false);
    expect(asked).toBe(0);
  });

  test("asks again when the device can't read what was allowed", async () => {
    const failing: AiChoiceStorage = {
      getItem: () => Promise.reject(new Error("storage unavailable")),
      setItem: () => undefined,
    };
    let asked = 0;
    await askBeforeAi(aiChoiceOnDevice(failing), async () => {
      asked += 1;
      return false;
    });
    expect(asked).toBe(1);
  });

  test("treats an unreadable saved choice as nothing allowed yet", async () => {
    const { storage, saved } = syncStorage();
    saved.set(aiChoiceStorageKey, "yes");
    await expect(aiChoiceOnDevice(storage).load()).resolves.toEqual({
      enabled: true,
      consented: false,
    });
  });
});
