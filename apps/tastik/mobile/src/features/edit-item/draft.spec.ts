import type { Item } from "@tastik/contracts";
import { expect, test } from "vitest";
import { draftFields, draftOf, parseLink, type ItemDraft } from "./draft.ts";

const eggs: Item = {
  id: "4b8f7d3e-0d6a-4c51-9f61-6f0f2a1d9e01",
  listId: "4b8f7d3e-0d6a-4c51-9f61-6f0f2a1d9e02",
  name: "Eggs",
  notes: "Free range\nThe big box",
  url: "https://www.example.com/eggs",
  tagId: null,
  addedBy: null,
  version: 3,
  kind: "stepper",
  done: false,
  count: 12,
  step: 6,
  createdAt: "2026-12-01T10:00:00.000Z",
  updatedAt: "2026-12-01T10:00:00.000Z",
};

test("accepts http and https links, and an empty field clears the link", () => {
  expect(parseLink(" https://example.com/x ")).toBe("https://example.com/x");
  expect(parseLink("http://example.com")).toBe("http://example.com");
  expect(parseLink("")).toBeNull();
  expect(parseLink("ftp://x")).toBeUndefined();
  expect(parseLink("example.com")).toBeUndefined();
});

test("sends only the fields of the kind the item changes to", () => {
  const draft = { ...draftOf(eggs, "en"), kind: "calculator" as const };
  expect(draftFields(draft, "en")).toEqual({
    name: "Eggs",
    notes: "Free range\nThe big box",
    url: "https://www.example.com/eggs",
    kind: "calculator",
    tagId: null,
    count: 12,
    amount: 0,
  });
});

test("names the problem instead of saving", () => {
  const problemWith = (changes: Partial<ItemDraft>) =>
    draftFields({ ...draftOf(eggs, "en"), ...changes }, "en");
  expect(problemWith({ name: " " })).toBe("name");
  expect(problemWith({ url: "ftp://x" })).toBe("url");
  expect(problemWith({ step: "0" })).toBe("step");
  expect(problemWith({ count: "-1" })).toBe("count");
  expect(problemWith({ kind: "calculator", amount: "1,000,000,001" })).toBe("amount");
  expect(problemWith({ kind: "calculator", amount: "1,500" })).toBe("amount");
});

test("a Brazilian count opens with a comma and saves as it was", () => {
  const draft = draftOf({ ...eggs, count: 1.5, step: 1.125 }, "pt-BR");
  expect(draft).toMatchObject({ count: "1,5", step: "1,125" });
  expect(draftFields(draft, "pt-BR")).toMatchObject({ count: 1.5, step: 1.125 });
});
