import type { Item } from "@tastik/contracts";
import { expect, test } from "vitest";
import { draftFields, draftOf, parseLink } from "./draft.ts";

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
  const draft = { ...draftOf(eggs), kind: "calculator" as const };
  expect(draftFields(draft)).toEqual({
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
  expect(draftFields({ ...draftOf(eggs), name: " " })).toBe("name");
  expect(draftFields({ ...draftOf(eggs), url: "ftp://x" })).toBe("url");
  expect(draftFields({ ...draftOf(eggs), step: "0" })).toBe("number");
});
