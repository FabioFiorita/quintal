import { expect, test, vi } from "vitest";
import { z } from "zod";
import { answersFor } from "./answers.ts";

test("answers the app's own page, never a frame inside it or another site", () => {
  const greet = vi.fn((name: string) => `Hello ${name}`);
  type Ask = Parameters<Parameters<typeof answersFor>[0]["handle"]>[1];
  const asks: Ask[] = [];
  const channels = { handle: (_channel: string, handler: Ask) => void asks.push(handler) };
  answersFor(channels, (address) => address.startsWith("example://app/"))(
    "greet",
    z.string(),
    greet,
  );
  const ask: Ask = (...asked) => asks[0]?.(...asked);
  const mainFrame = { url: "example://app/account" };
  const from = (senderFrame: { url: string } | null, main = mainFrame) => ({
    sender: { mainFrame: main },
    senderFrame,
  });
  expect(ask(from(mainFrame), "Ana")).toBe("Hello Ana");
  const elsewhere = { url: "https://example.com/" };
  expect(() => ask(from({ url: "example://app/shown.html" }), "Ana")).toThrow("Refused");
  expect(() => ask(from(elsewhere, elsewhere), "Ana")).toThrow("Refused");
  expect(() => ask(from(null), "Ana")).toThrow("Refused");
  expect(() => ask(from(mainFrame), { name: "Ana" })).toThrow();
  expect(greet).toHaveBeenCalledTimes(1);
});
