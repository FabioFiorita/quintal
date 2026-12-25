import { expect, test } from "vitest";
import { aiChoices } from "./choices.ts";

function device(saved: Record<string, unknown> = {}) {
  const items = new Map(Object.entries(saved).map(([key, value]) => [key, JSON.stringify(value)]));
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  };
}

const notAsked = { enabled: true, consented: false };
const off = { enabled: false, consented: false };

test("each account gives its own permission, remembered on the device", async () => {
  const phone = device();
  await aiChoices(phone)("ana").allow();
  expect(await aiChoices(phone)("ana").load()).toEqual({ enabled: true, consented: true });
  expect(await aiChoices(phone)("bia").load()).toEqual(notAsked);
});

test("a permission once given for the whole device counts for nobody", async () => {
  const phone = device({ "ai-choice": { enabled: true, aiConsent: true } });
  expect(await aiChoices(phone)("ana").load()).toEqual(notAsked);
});

test("AI turned off for the whole device stays off for the first account, and only for it", async () => {
  const phone = device({ "ai-choice": { enabled: false, aiConsent: false } });
  expect(await aiChoices(phone)("ana").load()).toEqual(off);
  expect(await aiChoices(phone)("bia").load()).toEqual(notAsked);
  expect(await aiChoices(phone)("ana").load()).toEqual(off);
});

test("an account that already answered keeps its answer over the device's", async () => {
  const phone = device({
    "ai-choice": { enabled: false, aiConsent: false },
    "ai-choice:ana": { enabled: true, aiConsent: true },
  });
  expect(await aiChoices(phone)("ana").load()).toEqual({ enabled: true, consented: true });
  expect(await aiChoices(phone)("bia").load()).toEqual(notAsked);
});

test("AI is off while nobody is signed in, and leaves the device's old answer for an account", async () => {
  const phone = device({ "ai-choice": { enabled: false, aiConsent: false } });
  const choices = aiChoices(phone);
  await choices(undefined).allow();
  expect(await aiChoices(phone)(undefined).load()).toEqual(off);
  expect(await aiChoices(phone)("ana").load()).toEqual(off);
});
