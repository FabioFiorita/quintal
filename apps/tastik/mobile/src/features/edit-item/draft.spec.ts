import type { Item } from "@tastik/contracts";
import { expect, test } from "vitest";
import { draftFields, draftOf, linkHost, nextDraft, parseLink } from "./draft.ts";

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

test("shows a link by its host", () => {
  expect(linkHost("https://www.example.com/eggs?x=1")).toBe("example.com");
  expect(linkHost("https://shop.example.com:8080/")).toBe("shop.example.com:8080");
});

test("keeps every field of the item being edited", () => {
  expect(draftFields(draftOf(eggs, "simple"))).toEqual({
    name: "Eggs",
    notes: "Free range\nThe big box",
    url: "https://www.example.com/eggs",
    kind: "stepper",
    tagId: null,
    count: 12,
    step: 6,
  });
});

test("sends only the fields of the kind the item changes to", () => {
  const draft = { ...draftOf(eggs, "simple"), kind: "calculator" as const };
  expect(draftFields(draft)).toEqual({
    name: "Eggs",
    notes: "Free range\nThe big box",
    url: "https://www.example.com/eggs",
    kind: "calculator",
    tagId: null,
    amount: 0,
  });
});

test("names the problem instead of saving", () => {
  expect(draftFields({ ...draftOf(eggs, "simple"), name: " " })).toBe("name");
  expect(draftFields({ ...draftOf(eggs, "simple"), url: "ftp://x" })).toBe("url");
  expect(draftFields({ ...draftOf(eggs, "simple"), step: "0" })).toBe("number");
});

test("starts the next item empty, keeping its kind, stage and tag", () => {
  const tagId = "4b8f7d3e-0d6a-4c51-9f61-6f0f2a1d9e03";
  const draft = { ...draftOf(undefined, "kanban", "Paint", tagId), stage: "doing" as const };
  expect(nextDraft(draft)).toEqual({ ...draftOf(undefined, "kanban", "", tagId), stage: "doing" });
  expect(nextDraft(draft).name).toBe("");
});

test("keeps an item's tag, and sends a cleared tag as null", () => {
  const tagId = "4b8f7d3e-0d6a-4c51-9f61-6f0f2a1d9e03";
  expect(draftOf({ ...eggs, tagId }, "simple").tagId).toBe(tagId);
  expect(draftFields({ ...draftOf({ ...eggs, tagId }, "simple"), tagId: null })).toMatchObject({
    tagId: null,
  });
});
