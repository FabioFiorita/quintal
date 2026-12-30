import { expect, test, vi } from "vitest";
import { z } from "zod";
import { answersFor } from "../src/requests.ts";
import { linkedPath, windowRules } from "../src/window-rules.ts";

const site = "https://porcelain.example";
const { isSite, mayOpen } = windowRules(site);

test.for([
  [`${site}/settings`, true, false],
  [`${site}/api/shown/abc/page.html`, false, true],
  [`${site}/api/projects`, false, false],
  ["https://porcelain.example.com/", false, false],
  ["https://ana@outside.example/", false, false],
  ["porcelain-v2://app/", false, false],
  ["javascript:alert(1)", false, false],
] as const)("%s opens only where it belongs", ([address, inWindow, inFrame]) => {
  expect(mayOpen(address, true)).toBe(inWindow);
  expect(mayOpen(address, false)).toBe(inFrame);
});

test("a link opens its review, and nothing else", () => {
  const id = "0b7e3a52-1c4d-4e8f-9a6b-2d5c8f1e7a90";
  expect(linkedPath(`porcelain-v2://topics/${id}`)).toBe(`/topics/${id}/explainer`);
  expect(linkedPath(`porcelain-v2://topics/${id}/review`)).toBe(`/topics/${id}/review`);
  expect(linkedPath("porcelain-v2://settings")).toBeUndefined();
});

test("answers the app's own page, never a frame inside it or another site", () => {
  const greet = vi.fn((name: string) => `Hello ${name}`);
  type Ask = Parameters<Parameters<typeof answersFor>[0]["handle"]>[1];
  const asks: Ask[] = [];
  const channels = { handle: (_channel: string, handler: Ask) => void asks.push(handler) };
  answersFor(channels, isSite)("greet", z.string(), greet);
  const ask: Ask = (...asked) => asks[0]?.(...asked);
  const mainFrame = { url: `${site}/settings` };
  const from = (senderFrame: { url: string } | null, main = mainFrame) => ({
    sender: { mainFrame: main },
    senderFrame,
  });
  expect(ask(from(mainFrame), "Ana")).toBe("Hello Ana");
  const elsewhere = { url: "https://example.com/" };
  expect(() => ask(from({ url: `${site}/api/shown/abc/page.html` }), "Ana")).toThrow("Refused");
  expect(() => ask(from(elsewhere, elsewhere), "Ana")).toThrow("Refused");
  expect(() => ask(from(null), "Ana")).toThrow("Refused");
  expect(() => ask(from(mainFrame), { name: "Ana" })).toThrow();
  expect(greet).toHaveBeenCalledTimes(1);
});
