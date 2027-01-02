import { expect, test } from "vitest";
import { inTurn } from "./joined.ts";

test("who asks while a reading runs shares the next one, so nobody gets an answer older than the question", async () => {
  let commit = 1;
  let readings = 0;
  const owner = {};
  const gate = Promise.withResolvers<void>();
  const read = () =>
    inTurn(owner, "head", async () => {
      readings += 1;
      const seen = commit;
      await gate.promise;
      return seen;
    });
  const early = read();
  commit = 2;
  const late = [read(), read(), read()];
  gate.resolve();
  expect(await early).toBe(1);
  expect(await Promise.all(late)).toEqual([2, 2, 2]);
  expect(readings).toBe(2);
});
