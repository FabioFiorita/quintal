import { changesSchema, pickedBreaksSchema } from "@porcelain/contracts";
import { expect, test } from "vitest";
import { testDaemon, testRepository } from "../../testing.ts";

const was = "export const limit = 3;";
const good = { path: "src/retry.ts", line: 1, was, becomes: "export const limit = 300;" };

async function picking(breaks: readonly unknown[]) {
  const repository = testRepository();
  const daemon = testDaemon({
    askChecker: async ({ schema }) => ({
      checkedBy: "claude",
      value: schema.parse({ breaks }),
      problem: null,
    }),
  });
  const { id } = await daemon.review(repository.root);
  const pick = () => daemon.call("POST", `/topics/${id}/breaks/pick`, { command: "npm test" });
  const save = (headSha: string, tried: unknown) =>
    daemon.call("PUT", `/topics/${id}/breaks`, { headSha, breaks: [tried] });
  const shown = async () =>
    changesSchema.parse(await (await daemon.call("GET", `/topics/${id}/changes`)).json()).breaks;
  return { ...repository, pick, save, shown };
}

test("only a line that the change added can be broken, and never in a test", async () => {
  const { pick, commit, root } = await picking([
    { ...good, text: "It tries 300 times." },
    { ...good, text: "The same line, said to be elsewhere.", line: 40, becomes: "" },
    { ...good, text: "Nothing is different.", becomes: `  ${was}` },
    { ...good, text: "Not in this change.", line: 2, was: "export const wait = 100;" },
    { ...good, text: "Made up.", was: "export const limit = 9;" },
    { ...good, text: "A test.", path: "src/retry.spec.ts", line: 1, was: "expect(limit).toBe(3);" },
    { ...good, text: "Outside.", path: "../secret.ts" },
  ]);
  commit("Test it", { "src/retry.spec.ts": "expect(limit).toBe(3);\n" });
  const picked = pickedBreaksSchema.parse(await (await pick()).json());
  expect(picked).toMatchObject({ root, problem: null });
  expect(picked.breaks).toEqual([
    { path: good.path, line: 1, becomes: good.becomes, text: "It tries 300 times." },
    { path: good.path, line: 1, becomes: "", text: "The same line, said to be elsewhere." },
  ]);
});

test("what the tests noticed counts for one commit, and uncommitted work is refused", async () => {
  const { pick, save, shown, commit, write, git } = await picking([]);
  const tried = { path: good.path, line: 1, becomes: "", text: "It never stops.", noticed: false };
  const head = git("rev-parse", "HEAD");
  expect(await shown()).toBeNull();
  expect((await save(head, tried)).status).toBe(204);
  expect(await shown()).toEqual([tried]);
  write("src/retry.ts", "export const limit = 4;\n");
  expect((await pick()).status).toBe(409);
  commit("Four", { "src/retry.ts": "export const limit = 4;\n" });
  expect(await shown()).toBeNull();
  expect((await save(head, tried)).status).toBe(409);
});
