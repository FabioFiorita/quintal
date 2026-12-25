import type { Item } from "@tastik/contracts";
import { expect, test } from "vitest";
import { changesTyped, typedDraft, type TypedDraft } from "./draft.ts";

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

test("names one problem at a time, from the top of the form", () => {
  const problemWith = (changes: Partial<TypedDraft>) =>
    changesTyped(eggs, { ...typedDraft(eggs, "en"), ...changes }, "en");
  expect(problemWith({ name: " " })).toBe("name");
  expect(problemWith({ url: "ftp://x", step: "0" })).toBe("url");
  expect(problemWith({ step: "0" })).toBe("step");
  expect(problemWith({ count: "-1", step: "0" })).toBe("count");
  expect(problemWith({ kind: "calculator", amount: "1,000,000,001" })).toBe("amount");
  expect(problemWith({ kind: "calculator", amount: "1,500", count: "" })).toBe("amount");
});

test("a Brazilian count opens with a comma and saves as it was", () => {
  const draft = typedDraft({ ...eggs, count: 1.5, step: 1.125 }, "pt-BR");
  expect(draft).toMatchObject({ count: "1,5", step: "1,125" });
  expect(changesTyped(eggs, draft, "pt-BR")).toMatchObject({ count: 1.5, step: 1.125 });
});
