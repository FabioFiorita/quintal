import { expect, test } from "vitest";
import { aiChoices } from "./ai-choice.ts";

function browserStorage(saved: Record<string, unknown> = {}) {
  const items = new Map(Object.entries(saved).map(([key, value]) => [key, JSON.stringify(value)]));
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
  };
}

test("a permission given for OpenAI never counts for Claude, and the account is asked again", async () => {
  const storage = browserStorage({
    "ai-choice:openai-tags:ana": { enabled: true, openaiConsent: true },
  });
  expect(await aiChoices(storage)("ana").load()).toEqual({ enabled: true, consented: false });
  await aiChoices(storage)("ana").allow();
  expect(await aiChoices(storage)("ana").load()).toEqual({ enabled: true, consented: true });
  expect(await aiChoices(storage)("bia").load()).toEqual({ enabled: true, consented: false });
});

test("AI features turned off while OpenAI was the provider stay off until turned on again", async () => {
  const storage = browserStorage({
    "ai-choice:openai-tags:ana": { enabled: false, openaiConsent: false },
  });
  expect(await aiChoices(storage)("ana").load()).toEqual({ enabled: false, consented: false });
  await aiChoices(storage)("ana").setEnabled(true);
  expect(await aiChoices(storage)("ana").load()).toEqual({ enabled: true, consented: false });
});
