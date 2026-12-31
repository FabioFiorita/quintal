import { expect, test } from "vitest";
import { contentPolicy } from "./content-policy.ts";

const rules = (server: string, own?: Parameters<typeof contentPolicy>[1]) =>
  new Map(
    contentPolicy(server, own)
      .split("; ")
      .map((rule) => rule.split(" "))
      .map(([directive = "", ...allowed]) => [directive, allowed]),
  );

test("the window may reach its server for requests and for live updates", () => {
  expect(rules("https://example.com").get("connect-src")).toEqual([
    "'self'",
    "https://example.com",
    "wss://example.com",
    "https://us.i.posthog.com",
  ]);
  expect(rules("http://127.0.0.1:4100").get("connect-src")).toContain("ws://127.0.0.1:4100");
});

test("a product adds what its own pages load, and frames stay closed until one does", () => {
  const closed = rules("https://example.com");
  expect(closed.get("default-src")).toEqual(["'none'"]);
  expect(closed.has("frame-src")).toBe(false);
  const own = rules("https://example.com", {
    "connect-src": ["https://sells.example.com"],
    "frame-src": ["https://example.com/shown/"],
  });
  expect(own.get("connect-src")).toContain("https://sells.example.com");
  expect(own.get("frame-src")).toEqual(["https://example.com/shown/"]);
});
