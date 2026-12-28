import { expect, test, vi } from "vitest";
import { z } from "zod";
import { answerPage } from "../src/requests.ts";
import { mayOpen } from "../src/window-rules.ts";

const app = "porcelain-v2://app";

test.for([
  [`${app}/settings`, true, false],
  [`${app}/api/tickets/abc/page.html`, false, true],
  [`${app}/api/projects`, false, false],
  ["porcelain-v2://app.example.com/", false, false],
  ["porcelain-v2://ana:secret@app/", false, false],
  ["javascript:alert(1)", false, false],
] as const)("%s opens only where it belongs", ([address, inWindow, inFrame]) => {
  expect(mayOpen(address, true)).toBe(inWindow);
  expect(mayOpen(address, false)).toBe(inFrame);
});

test("answers the app's own page, never a frame inside it or another site", () => {
  const answer = vi.fn((name: string) => `Hello ${name}`);
  type Ask = Parameters<Parameters<typeof answerPage>[0]["handle"]>[1];
  let ask: Ask | undefined;
  answerPage({ handle: (_channel, handler) => (ask = handler) }, "greet", z.string(), answer);
  const mainFrame = { url: `${app}/settings` };
  const from = (senderFrame: { url: string } | null, main = mainFrame) => ({
    sender: { mainFrame: main },
    senderFrame,
  });
  expect(ask?.(from(mainFrame), "Ana")).toBe("Hello Ana");
  const elsewhere = { url: "https://example.com/" };
  expect(() => ask?.(from({ url: `${app}/api/tickets/abc/page.html` }), "Ana")).toThrow("Refused");
  expect(() => ask?.(from(elsewhere, elsewhere), "Ana")).toThrow("Refused");
  expect(() => ask?.(from(null), "Ana")).toThrow("Refused");
  expect(() => ask?.(from(mainFrame), { name: "Ana" })).toThrow();
  expect(answer).toHaveBeenCalledTimes(1);
});
