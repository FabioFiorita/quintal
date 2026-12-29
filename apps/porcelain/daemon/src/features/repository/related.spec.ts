import { changesSchema, groupingSchema, topicDetailSchema } from "@porcelain/contracts";
import { expect, test } from "vitest";
import { limitClaim, testDaemon, testRepository } from "../../testing.ts";
import type { AskChecker } from "../claims/checker.ts";
import { listLimit } from "./edits.ts";
import { followCommits } from "./related.ts";

const story = { why: "Retries took too long.", now: "They stop sooner." };

async function grouping(
  answers: (prompt: string) => unknown = () => ({ groups: [] }),
  surprising: (prompt: string) => unknown = () => [],
) {
  const repository = testRepository();
  const prompts: string[] = [];
  const askChecker: AskChecker = async ({ prompt, schema }) => {
    if (prompt.startsWith("A coding agent made")) {
      const lines = await surprising(prompt);
      return lines
        ? { checkedBy: "claude", value: schema.parse({ lines }), problem: null }
        : { checkedBy: null, value: null, problem: "checker_timed_out" };
    }
    prompts.push(prompt);
    const answer = { ...story, ...(answers(prompt) as object) };
    return { checkedBy: "claude", value: schema.parse(answer), problem: null };
  };
  const { call, review, context } = testDaemon({ askChecker });
  const { id } = await review(repository.root);
  const at = `/topics/${id}/changes`;
  const ask = async (method: string, body: unknown = {}) =>
    groupingSchema.parse(await (await call(method, `${at}/groups`, body)).json());
  const read = async () => changesSchema.parse(await (await call("GET", at)).json());
  const everyPath = async () => {
    const { files, related } = await read();
    const inPart = ({ core, repeats }: { core: string[]; repeats: string[] }) => [
      ...core,
      ...repeats,
    ];
    const shown = [...related!.groups.flatMap(inPart), ...related!.other];
    expect(shown.toSorted()).toEqual(files.map(({ path }) => path));
    for (const group of related!.groups) {
      const named = group.sections.flatMap(inPart);
      expect(new Set(named).size).toBe(named.length);
      expect(inPart(group)).toEqual(expect.arrayContaining(named));
    }
    return related!;
  };
  const supporting = async () =>
    (await read()).files.flatMap(({ path, supporting: backs }) => (backs ? [path] : []));
  const follow = () => followCommits(context, id);
  return { ...repository, prompts, call, at, ask, read, everyPath, supporting, follow };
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
      { title: "Say why", core: ["src/b.ts"], repeats: ["docs/guide.md"] },
    ],
    other: ["src/c.ts"],
    madeBy: null,
    current: true,
  });
  const unknown = { groups: [{ title: "Made up", core: ["src/made-up.ts"] }] };
  expect((await call("PUT", `${at}/groups`, unknown)).status).toBe(400);
  expect((await everyPath()).groups).toHaveLength(2);
});

test("the agent decides which files only support the change, and names decide the rest", async () => {
  const numberOf = (prompt: string, name: string) =>
    new RegExp(`^(\\d+)\\. ${name}`, "m").exec(prompt)?.[1] ?? "";
  const { prompts, commit, ask, everyPath, supporting } = await grouping((prompt) => ({
    groups: [
      {
        title: "Tidy",
        summary: "",
        core: "",
        repeats: "",
        sections: [],
        supporting: numberOf(prompt, "old"),
        evidence: "",
      },
      {
        title: "Check every push",
        summary: "",
        core: numberOf(prompt, "check.yml"),
        repeats: "",
        sections: [],
        supporting: ["run.spec.ts", "tryout.ts"].map((name) => numberOf(prompt, name)).join(", "),
        evidence: "",
      },
    ],
  }));
  commit("Check", {
    ".github/workflows/check.yml": "run: all\n",
    "src/run.spec.ts": "expect(run);\n",
    "src/tryout.ts": "run(sample);\n",
    "test/old.ts": "old();\n",
  });
  expect(await supporting()).toEqual([
    ".github/workflows/check.yml",
    "src/run.spec.ts",
    "test/old.ts",
  ]);
  await ask("POST");
  expect(prompts[0]).toMatch(/^\d+\. run\.spec\.ts \[tests\] added/m);
  const { groups } = await everyPath();
  expect(groups).toMatchObject([
    { title: "Check every push", core: [".github/workflows/check.yml"] },
    { title: "Tidy", core: [], repeats: ["test/old.ts"] },
  ]);
  const decided = ["src/run.spec.ts", "src/tryout.ts", "test/old.ts"];
  expect(await supporting()).toEqual(decided);
  commit("Test more", { "src/more.spec.ts": "more();\n" });
  expect(await supporting()).toEqual([...decided, "src/more.spec.ts"].toSorted());
});

test("a builder that names no supporting files gets its tests moved behind the code", async () => {
  const { commit, ask, everyPath, supporting } = await grouping();
  commit("Wait", { "src/wait.spec.ts": "wait();\n", "src/wait.ts": "wait;\n" });
  const sent = await ask("PUT", {
    groups: [{ title: "Wait", core: ["src/wait.spec.ts"], repeats: ["src/wait.ts"] }],
  });
  expect(sent.groups).toEqual([{ title: "Wait", files: 2, supporting: 1, sections: [] }]);
  const [group] = (await everyPath()).groups;
  expect(group).toMatchObject({ core: ["src/wait.ts"], repeats: ["src/wait.spec.ts"] });
  expect(await supporting()).toContain("src/wait.spec.ts");
});

test("a test always supports the change, deleted or shorter, wherever the builder put it", async () => {
  const { git, commit, ask, read, everyPath, supporting } = await grouping();
  git("switch", "--quiet", "main");
  const lines = (count: number) => "expect(limit);\n".repeat(count);
  commit("Test", { "test/gone.ts": lines(3), "test/less.ts": lines(3), "test/more.ts": lines(1) });
  git("switch", "--quiet", "feature");
  git("merge", "--quiet", "main");
  git("rm", "--quiet", "test/gone.ts");
  commit("Weaken", { "test/less.ts": lines(1), "test/more.ts": lines(3) });
  const tests = ["test/gone.ts", "test/less.ts", "test/more.ts"];
  expect(await supporting()).toEqual(tests);
  await ask("PUT", {
    groups: [
      {
        title: "Lower the limit",
        core: ["src/retry.ts", "test/gone.ts"],
        sections: [{ title: "Expect less", core: ["test/less.ts"] }],
        supporting: ["test/more.ts"],
      },
    ],
  });
  expect(await supporting()).toEqual(tests);
  expect((await everyPath()).groups).toMatchObject([{ core: ["src/retry.ts"], sections: [] }]);
  const kinds = (await read()).files.map(({ supportKind }) => supportKind);
  expect(kinds).toEqual([null, "tests", "tests", "tests"]);
});

test("named sections keep every file once, for apps that don't know sections too", async () => {
  const { commit, ask, everyPath } = await grouping();
  const names = ["a", "b", "c", "d", "e"].map((name) => `src/${name}.ts`);
  commit("Move and fix", {
    ...Object.fromEntries(names.map((path) => [path, `${path}\n`])),
    "src/a.spec.ts": "a();\n",
  });
  const sent = await ask("PUT", {
    groups: [
      {
        title: "Tidy the desks",
        core: ["src/retry.ts"],
        repeats: ["src/e.ts"],
        sections: [
          { title: "Keep the cart", core: ["src/a.ts"], repeats: ["src/a.spec.ts"] },
          { title: "Swap the client", repeats: ["src/b.ts", "src/c.ts", "src/a.ts"] },
          { title: "Nothing here", repeats: ["src/b.ts", "src/gone.ts"] },
        ],
      },
      { title: "Only an edit", sections: [{ title: "Rename it", repeats: ["src/d.ts"] }] },
    ],
  });
  expect(sent).toMatchObject({ ignored: ["src/gone.ts"], other: [] });
  expect(sent.groups.map(({ files, sections }) => [files, sections])).toEqual([
    [
      6,
      [
        { title: "Keep the cart", files: 1 },
        { title: "Swap the client", files: 2 },
      ],
    ],
    [1, [{ title: "Rename it", files: 1 }]],
  ]);
  const [tidy, only] = (await everyPath()).groups;
  expect(tidy).toMatchObject({
    core: ["src/retry.ts", "src/a.ts"],
    repeats: ["src/e.ts", "src/b.ts", "src/c.ts", "src/a.spec.ts"],
    sections: [
      { title: "Keep the cart", core: ["src/a.ts"], repeats: [] },
      { title: "Swap the client", core: [], repeats: ["src/b.ts", "src/c.ts"] },
    ],
  });
  expect(only).toMatchObject({ core: [], repeats: ["src/d.ts"] });
});

test("a small change is asked for a few groups, a large one for three to eight chapters", async () => {
  const { prompts, git, commit, ask } = await grouping();
  git("mv", "docs/notes.md", "src/notes.ts");
  commit("Move", {});
  await ask("POST");
  expect(prompts[0]).toContain("Answer with one to four groups,");
  expect(prompts[0]).toMatch(/^\d+\. notes\.ts \[same code\] renamed/m);
  const many = Array.from({ length: 20 }, (_, index) => [`src/part-${index}.ts`, `${index};\n`]);
  commit("Build more", Object.fromEntries(many));
  await ask("POST");
  expect(prompts[1]).toContain("Answer with three to eight groups, however large the change is,");
});

test("claims hand a change over, so a fresh agent groups it and places its evidence", async () => {
  const { prompts, call, at, read } = await grouping((prompt) =>
    prompt.startsWith("Group")
      ? {
          groups: [
            {
              title: "Lower the limit",
              summary: "",
              core: "1",
              repeats: "",
              sections: [],
              supporting: "",
              evidence: "2, 9",
            },
          ],
        }
      : {},
  );
  const metric = { before: "5", after: "3", delta: "2 fewer" };
  const evidence = ["Whole run", "Attempts"].map((title, index) => ({
    id: `evidence-${index + 1}`,
    kind: "metric",
    title,
    metric,
  }));
  const topic = at.replace("/changes", "");
  await call("POST", `${topic}/evidence`, { evidence });
  await call("POST", `${topic}/claims`, { claims: [limitClaim] });
  await expect
    .poll(async () => (await read()).related)
    .toMatchObject({
      groups: [{ title: "Lower the limit", evidence: ["evidence-2"] }],
      madeBy: "claude",
      story,
    });
  expect(prompts[0]).toContain("2. Attempts");
  expect(prompts).toHaveLength(1);
});

test("an agent is asked once for the same commits, and groups from earlier ones say so", async () => {
  const one = {
    title: "Lower the limit",
    summary: "",
    core: "1",
    repeats: "",
    sections: [],
    supporting: "",
    evidence: "",
  };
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

test("new commits are grouped without asking, and what was marked stays marked", async () => {
  const one = {
    title: "Lower the limit",
    summary: "",
    core: "1",
    repeats: "",
    sections: [],
    supporting: "",
    evidence: "",
  };
  const { prompts, commit, call, at, ask, read, follow } = await grouping(() => ({
    groups: [one],
  }));
  await follow();
  expect(prompts).toEqual([]);
  await ask("POST");
  const { files } = await read();
  await call("PUT", `${at}/reviewed`, { scope: "topic", reviewed: true, files });
  commit("Wait longer", { "src/wait.ts": "export const wait = 200;\n" });
  await follow();
  await expect.poll(async () => (await read()).related?.current).toBe(true);
  expect(prompts).toHaveLength(2);
  expect((await read()).files.map(({ path, reviewed }) => [path, reviewed])).toEqual([
    ["src/retry.ts", true],
    ["src/wait.ts", false],
  ]);
});

test("commits that arrive while an agent groups are grouped too, and a builder's own groups win", async () => {
  const one = {
    title: "By the agent",
    summary: "",
    core: "1",
    repeats: "",
    sections: [],
    supporting: "",
    evidence: "",
  };
  const during: (() => unknown)[] = [];
  const { prompts, commit, ask, everyPath } = await grouping(
    () => ({ groups: [one] }),
    async () => {
      await during.shift()?.();
      return [];
    },
  );
  during.push(async () => {
    commit("Wait longer", { "src/wait.ts": "export const wait = 200;\n" });
    await everyPath().catch(() => undefined);
  });
  await ask("POST");
  expect(prompts).toHaveLength(2);
  expect(await everyPath()).toMatchObject({ current: true, madeBy: "claude" });
  commit("Wait less", { "src/wait.ts": "export const wait = 50;\n" });
  const groups = [{ title: "By the builder", core: ["src/retry.ts"], repeats: ["src/wait.ts"] }];
  during.push(() => ask("PUT", { groups }));
  await ask("POST");
  expect(await everyPath()).toMatchObject({ current: true, madeBy: null });
});

test("1,200 changed files fit in one bounded question and all come back", async () => {
  const { prompts, git, commit, ask, everyPath } = await grouping((prompt) => {
    const same = /^(\d+)\. 700 files with the same edit/m.exec(prompt)?.[1] ?? "";
    return {
      groups: [
        {
          title: "Limit every route",
          summary: "",
          core: same,
          repeats: "",
          sections: [],
          supporting: "",
          evidence: "",
        },
        {
          title: "Name each service",
          summary: "",
          core: "2",
          repeats: "3-400, 9000-9999999",
          sections: [],
          supporting: "",
          evidence: "",
        },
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

test("the agent that looks for mistakes reads the lines a test lost and gained", async () => {
  const seen: string[] = [];
  const { git, commit, ask } = await grouping(undefined, (prompt) => {
    seen.push(prompt);
    return [];
  });
  const checks = (check: string) => ({ "src/retry.spec.ts": `expect(limit).${check};\n` });
  git("switch", "--quiet", "main");
  commit("Test", checks("toBe(5)"));
  git("switch", "--quiet", "feature");
  git("merge", "--quiet", "main");
  commit("Weaken", checks("toBeDefined()"));
  await ask("POST");
  expect(seen[0]).toContain(
    "### src/retry.spec.ts modified +1 -1\n-expect(limit).toBe(5);\n+expect(limit).toBeDefined();",
  );
});

test("a surprise stands on a changed line that Git confirms, and a failed look says nothing", async () => {
  const line = { why: "Compared both.", reaction: "asks", path: "src/retry.ts" };
  const answers: unknown[] = [
    [
      { ...line, kind: "added", text: "Three tries now.", quote: "  export  const limit = 3;" },
      {
        ...line,
        kind: "removed",
        text: "Five tries are gone.",
        quote: "export const limit = 5;",
      },
      { ...line, kind: "added", text: "Made up.", quote: "export const limit = 9;" },
      { ...line, kind: "added", text: "Other file.", quote: "x", path: "../secret.txt" },
      { ...line, kind: "added", text: "Of course.", quote: "x", reaction: "shrugs" },
    ],
    undefined,
  ];
  const asked: boolean[] = [];
  const { ask, read, call, at } = await grouping(
    () => ({
      groups: [
        {
          title: "Limit",
          summary: "",
          core: "1",
          repeats: "",
          sections: [],
          supporting: "",
          evidence: "",
        },
      ],
    }),
    (prompt) => {
      asked.push(prompt.includes("<request>\nTry less often.\n</request>"));
      return answers.shift();
    },
  );
  const { topic } = topicDetailSchema.parse(
    await (await call("GET", at.replace("/changes", ""))).json(),
  );
  const { projectId, slug } = topic;
  await call("POST", "/topics", { projectId, slug, asked: "Try less often." });
  await ask("POST");
  expect((await read()).related?.surprises).toMatchObject([
    { text: "Three tries now.", side: "after", line: 1 },
    { text: "Five tries are gone.", side: "before", line: 1 },
  ]);
  await ask("POST", { again: true });
  expect((await read()).related?.surprises).toBeNull();
  expect(asked).toEqual([true, true]);
});

test("a draft is grouped once it is ready, not while its agent changes it", async () => {
  const { prompts, call, at } = await grouping();
  const address = at.replace("/changes", "");
  const { topic } = topicDetailSchema.parse(await (await call("GET", address)).json());
  const { projectId, slug } = topic;
  const upsert = (draft: boolean) => call("POST", "/topics", { projectId, slug, draft });
  await upsert(true);
  await call("POST", `${address}/claims`, { claims: [limitClaim] });
  await upsert(true);
  expect(prompts).toEqual([]);
  await upsert(false);
  await expect.poll(() => prompts.length).toBe(1);
});
