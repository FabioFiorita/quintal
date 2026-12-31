import { expect, test } from "vitest";
import { linkedPath } from "../src/links.ts";

test("a link opens its review, and nothing else", () => {
  const id = "0b7e3a52-1c4d-4e8f-9a6b-2d5c8f1e7a90";
  expect(linkedPath(`porcelain-v2://topics/${id}`)).toBe(`/topics/${id}/explainer`);
  expect(linkedPath(`porcelain-v2://topics/${id}/review`)).toBe(`/topics/${id}/review`);
  expect(linkedPath("porcelain-v2://settings")).toBeUndefined();
});
