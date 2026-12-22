import { expect, test } from "vitest";
import { servers } from "../scripts/build.ts";
import { contentPolicy } from "../src/content-policy.mjs";

function connectsTo(server: string | null) {
  const rule = contentPolicy(server)
    .split("; ")
    .find((directive) => directive.startsWith("connect-src "));
  return rule?.split(" ").slice(1);
}

test("the window may reach its server for requests and for live updates", () => {
  expect(connectsTo(servers.production)).toEqual([
    "'self'",
    "https://tastik.fabiofiorita.com",
    "wss://tastik.fabiofiorita.com",
    "https://api.revenuecat.com",
    "https://us.i.posthog.com",
  ]);
  expect(connectsTo("http://127.0.0.1:4100")).toContain("ws://127.0.0.1:4100");
});

test("a build with no server reaches none", () => {
  expect(connectsTo(null)).toEqual([
    "'self'",
    "https://api.revenuecat.com",
    "https://us.i.posthog.com",
  ]);
});
