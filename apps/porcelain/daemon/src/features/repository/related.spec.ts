import { changesSchema, groupingSchema } from "@porcelain/contracts";
import { expect, test } from "vitest";
import { testDaemon, testRepository } from "../../testing.ts";
import type { AskChecker } from "../claims/checker.ts";
import { listLimit } from "./edits.ts";

async function grouping(answers: (prompt: string) => unknown = () => ({ groups: [] })) {
  const repository = testRepository();
  const prompts: string[] = [];
  const askChecker: AskChecker = async ({ prompt, schema }) => {
    prompts.push(prompt);
    return { checkedBy: "claude", value: schema.parse(answers(prompt)), problem: null };
  };
  const { call, review } = testDaemon({ askChecker });
  const { id } = await review(repository.root);
  const at = `/topics/${id}/changes`;
  const ask = async (method: string, body: unknown = {}) =>
    groupingSchema.parse(await (await call(method, `${at}/groups`, body)).json());
  const read = async () => changesSchema.parse(await (await call("GET", at)).json());
  const everyPath = async () => {
    const { files, related } = await read();
    const grouped = related!.groups.flatMap(({ core, repeats }) => [...core, ...repeats]);
    const shown = [...grouped, ...related!.other];
    expect(shown.toSorted()).toEqual(files.map(({ path }) => path));
    return related!;
  };
  return { ...repository, prompts, call, at, ask, read, everyPath };
}

test("a builder's groups hold each file Git lists once, and nothing else", async () => {
  const { git, commit, ask, everyPath, call, at } = await grouping();
  git("mv", "docs/notes.md", "docs/guide.md");
  commit("Call the limit", { "src/a.ts": "a\n", "src/b.ts": "b\n", "src/c.ts": "c\n" });
  const sent = await ask("PUT", {
    groups: [
      { title: "Lower the limit", core: ["./src/retry.ts"], repeats: ["src/a.ts", "src/b.ts"] },
      { title: "Say why", core: ["docs/notes.md", "src/b.ts"], repeats: ["src/a.ts"] },
      { title: "Made up", core: ["src/made-up.ts"], repeats: ["../secret.txt"] },
    ],
  });
  expect(sent.ignored).toEqual(["src/made-up.ts", "../secret.txt"]);
  expect(await everyPath()).toMatchObject({
    groups: [
      { title: "Lower the limit", core: ["src/retry.ts"], repeats: ["src/a.ts"] },
      { title: "Say why", core: ["docs/guide.md", "src/b.ts"], repeats: [] },
    ],
    other: ["src/c.ts"],
    madeBy: null,
    current: true,
  });
  const unknown = { groups: [{ title: "Made up", core: ["src/made-up.ts"] }] };
  expect((await call("PUT", `${at}/groups`, unknown)).status).toBe(400);
  expect((await everyPath()).groups).toHaveLength(2);
});

test("an agent is asked once for the same commits, and groups from earlier ones say so", async () => {
  const one = { title: "Lower the limit", summary: "", core: "1", repeats: "" };
  const { prompts, commit, ask, read, everyPath } = await grouping(() => ({ groups: [one] }));
  expect((await read()).related).toBeNull();
  await Promise.all([ask("POST"), ask("POST")]);
  await ask("POST");
  expect(prompts).toHaveLength(1);
  await ask("POST", { again: true });
  expect(prompts).toHaveLength(2);
  expect(await everyPath()).toMatchObject({ madeBy: "claude", current: true });
  commit("Wait longer", { "src/wait.ts": "export const wait = 200;\n" });
  expect(await everyPath()).toMatchObject({ current: false, other: ["src/wait.ts"] });
  await ask("POST");
  expect(prompts).toHaveLength(3);
  expect((await everyPath()).current).toBe(true);
});

test("1,200 changed files fit in one bounded question and all come back", async () => {
  const { prompts, git, commit, ask, everyPath } = await grouping((prompt) => {
    const same = /^(\d+)\. 700 files with the same edit/m.exec(prompt)?.[1] ?? "";
    return {
      groups: [
        { title: "Limit every route", summary: "", core: same, repeats: "" },
        { title: "Name each service", summary: "", core: "2", repeats: "3-400, 9000-9999999" },
      ],
    };
  });
  const files = (text: (index: number) => string) =>
    Object.fromEntries(
      Array.from({ length: 1200 }, (_, index) => [
        `src/modules/orders-and-payments/area-${index % 40}/service-${index}.ts`,
        text(index),
      ]),
    );
  git("switch", "--quiet", "main");
  commit(
    "Services",
    files((index) => `import a from "./${index}";\nold();\n`),
  );
  git("switch", "--quiet", "feature");
  git("merge", "--quiet", "main");
  const own = (index: number) => `service${index}(${"argument, ".repeat(80)});\n`;
  commit(
    "Limit",
    files((index) => (index < 700 ? `import b from "./${index}";\n` : own(index))),
  );
  await ask("POST");
  expect(prompts[0]!.length).toBeLessThan(listLimit + 5000);
  const { groups, other } = await everyPath();
  expect(groups.map(({ core, repeats }) => core.length + repeats.length)).toEqual([700, 399]);
  expect(groups[0]?.core).toHaveLength(1);
  expect(other).toHaveLength(102);
});
