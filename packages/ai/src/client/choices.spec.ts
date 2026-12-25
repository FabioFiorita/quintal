import { memoryStorage } from "@quintal/api/client/local";
import { expect, test } from "vitest";
import { aiChoices } from "./choices.ts";

function device(saved: Record<string, unknown> = {}) {
  return memoryStorage(
    Object.fromEntries(Object.entries(saved).map(([key, value]) => [key, JSON.stringify(value)])),
  );
}

const notAsked = { enabled: true, consented: false };
const off = { enabled: false, consented: false };

test("each account gives its own permission, remembered on the device", async () => {
  const phone = device();
  await aiChoices(phone)("ana").allow();
  expect(await aiChoices(phone)("ana").saved()).toEqual({ enabled: true, consented: true });
  expect(await aiChoices(phone)("bia").saved()).toEqual(notAsked);
});

test("a permission once given for the whole device counts for nobody", async () => {
  const phone = device({ "ai-choice": { enabled: true, aiConsent: true } });
  expect(await aiChoices(phone)("ana").saved()).toEqual(notAsked);
});

test("AI turned off for the whole device stays off for the first account, and only for it", async () => {
  const phone = device({ "ai-choice": { enabled: false, aiConsent: false } });
  expect(await aiChoices(phone)("ana").saved()).toEqual(off);
  expect(await aiChoices(phone)("bia").saved()).toEqual(notAsked);
  expect(await aiChoices(phone)("ana").saved()).toEqual(off);
});

test("an account that already answered keeps its answer over the device's", async () => {
  const phone = device({
    "ai-choice": { enabled: false, aiConsent: false },
    "ai-choice:ana": { enabled: true, aiConsent: true },
  });
  expect(await aiChoices(phone)("ana").saved()).toEqual({ enabled: true, consented: true });
  expect(await aiChoices(phone)("bia").saved()).toEqual(notAsked);
});

test("AI is off while nobody is signed in, and leaves the device's old answer for an account", async () => {
  const phone = device({ "ai-choice": { enabled: false, aiConsent: false } });
  const choices = aiChoices(phone);
  await choices(undefined).allow();
  expect(await aiChoices(phone)(undefined).saved()).toEqual(off);
  expect(await aiChoices(phone)("ana").saved()).toEqual(off);
});
