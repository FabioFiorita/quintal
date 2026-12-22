import { expect, test } from "vitest";
import { visitSource } from "./source.ts";

const address = "https://example.com/pt-BR";

test.each([
  ["", "direct"],
  ["https://example.com/privacy", "site"],
  ["https://www.google.com.br/", "search"],
  ["https://duckduckgo.com/", "search"],
  ["https://gemini.google.com/app", "assistant"],
  ["https://l.instagram.com/?u=x", "instagram"],
  ["https://notreddit.com/", "other"],
  ["android-app://com.reddit.frontpage/", "other"],
])("a visit from %j counts as %s", (referrer, source) => {
  expect(visitSource({ address, referrer })).toBe(source);
});

test("a link can name its source, and an unknown name is ignored", () => {
  const referrer = "https://www.google.com/";
  expect(visitSource({ address: `${address}?from=tiktok`, referrer })).toBe("tiktok");
  expect(visitSource({ address: `${address}?from=ana@example.com`, referrer })).toBe("search");
});
