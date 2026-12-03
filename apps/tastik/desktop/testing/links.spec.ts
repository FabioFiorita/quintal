import { expect, test } from "vitest";
import { linkedPath, linkedPathIn } from "../src/links.mjs";

const id = "0b5e4f7e-2b8f-4c38-9d1f-6f1f1d7f0c11";

test("turns a list link into the list's app path", () => {
  expect(linkedPath(`tastik://lists/${id}`)).toBe(`/lists/${id}`);
  expect(linkedPath(`tastik://lists/${id.toUpperCase()}/`)).toBe(`/lists/${id}`);
});

test("ignores anything that isn't a link to one list", () => {
  for (const link of [
    "tastik://lists/abc",
    `tastik://app/lists/${id}`,
    `tastik://lists/${id}/items`,
    `tastik://lists/${id}?next=https://outside.invalid`,
    `https://tastik.fabiofiorita.com/app/lists/${id}`,
    `tastik://user@lists/${id}`,
  ]) {
    expect(linkedPath(link)).toBeUndefined();
  }
});

test("finds the list link among the launch arguments", () => {
  expect(linkedPathIn(["electron", "--no-sandbox", "/app", `tastik://lists/${id}`])).toBe(
    `/lists/${id}`,
  );
  expect(linkedPathIn(["electron", "/app"])).toBeUndefined();
});
