import { expect, test } from "vitest";
import { aiChoices } from "./ai-choice.ts";

function browserStorage(saved: Record<string, unknown> = {}) {
  const items = new Map(Object.entries(saved).map(([key, value]) => [key, JSON.stringify(value)]));
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
  };
}

test("each account gives its own permission, remembered on the device", async () => {
  const storage = browserStorage({ "ai-choice": { enabled: true, aiConsent: true } });
  expect(await aiChoices(storage)("ana").load()).toEqual({ enabled: true, consented: false });
  await aiChoices(storage)("ana").allow();
  expect(await aiChoices(storage)("ana").load()).toEqual({ enabled: true, consented: true });
  expect(await aiChoices(storage)("bia").load()).toEqual({ enabled: true, consented: false });
});

test("AI features an account turned off stay off until turned on again, then ask", async () => {
  const storage = browserStorage();
  await aiChoices(storage)("ana").setEnabled(false);
  expect(await aiChoices(storage)("ana").load()).toEqual({ enabled: false, consented: false });
  await aiChoices(storage)("ana").setEnabled(true);
  expect(await aiChoices(storage)("ana").load()).toEqual({ enabled: true, consented: false });
});
