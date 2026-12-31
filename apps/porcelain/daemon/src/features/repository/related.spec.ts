import { changesSchema, groupingSchema, topicDetailSchema } from "@porcelain/contracts";
import { expect, test, vi } from "vitest";
import type { DaemonContext } from "../../context.ts";
import { followCommits } from "../../actions/look.ts";
import { claudeChecks, limitClaim, testDaemon, testRepository } from "../../testing.ts";
import type { AskChecker } from "../../checker.ts";

async function grouping(
  surprising: (prompt: string) => unknown = () => [],
  changes: Partial<DaemonContext> = {},
) {
  const repository = testRepository();
  const looks: string[] = [];
  const askChecker: AskChecker = async ({ prompt, schema }) => {
    looks.push(prompt);
    const lines = await surprising(prompt);
    return lines
      ? { checkedBy: "claude", value: schema.parse({ lines }), problem: null }
      : { checkedBy: null, value: null, problem: "checker_timed_out" };
  };
  const { call, review, context } = testDaemon({ askChecker, ...changes });
  const topic = await review(repository.root);
  const { id, projectId, slug } = topic;
  const at = `/topics/${id}/changes`;
  const set = async (groups: readonly unknown[]) =>
    groupingSchema.parse(await (await call("PUT", `${at}/groups`, { groups })).json());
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
  const looked = async () => {
    await vi.waitFor(async () => expect((await read()).related?.reading).toBe(false));
    return (await read()).related!;
  };
  return {
    ...repository,
    call,
    id,
    projectId,
    forget: () => context.store.saveProject({ ...context.store.project(projectId), checker: null }),
    at,
    set,
    read,
    looks,
    looked,
    everyPath,
    supporting,
    update: (changes: object) => call("POST", "/topics", { projectId, slug, ...changes }),
    follow: () => followCommits(context, id),
  };
}

test("a builder's groups hold each file Git lists once, and nothing else", async () => {
  const { git, commit, set, everyPath, call, at } = await grouping();
  git("mv", "docs/notes.md", "docs/guide.md");
  commit("Call the limit", { "src/a.ts": "a\n", "src/b.ts": "b\n", "src/c.ts": "c\n" });
  const sent = await set([
    { title: "Lower the limit", core: ["./src/retry.ts"], repeats: ["src/a.ts", "src/b.ts"] },
    { title: "Say why", core: ["docs/notes.md", "src/b.ts"], repeats: ["src/a.ts"] },
    { title: "Made up", core: ["src/made-up.ts"], repeats: ["../secret.txt"] },
  ]);
  expect(sent.ignored).toEqual(["src/made-up.ts", "../secret.txt"]);
  expect(await everyPath()).toMatchObject({
    groups: [
      { title: "Lower the limit", core: ["src/retry.ts"], repeats: ["src/a.ts"] },
      { title: "Say why", core: ["docs/guide.md", "src/b.ts"], repeats: [] },
    ],
    other: ["src/c.ts"],
    current: true,
  });
  const unknown = { groups: [{ title: "Made up", core: ["src/made-up.ts"] }] };
  expect((await call("PUT", `${at}/groups`, unknown)).status).toBe(400);
  expect((await everyPath()).groups).toHaveLength(2);
});

test("a builder that names no supporting files gets its tests moved behind the code", async () => {
  const { commit, set, everyPath, supporting } = await grouping();
  commit("Wait", { "src/wait.spec.ts": "wait();\n", "src/wait.ts": "wait;\n" });
  const sent = await set([{ title: "Wait", core: ["src/wait.spec.ts"], repeats: ["src/wait.ts"] }]);
  expect(sent.groups).toEqual([{ title: "Wait", files: 2, supporting: 1, sections: [] }]);
  const [group] = (await everyPath()).groups;
  expect(group).toMatchObject({ core: ["src/wait.ts"], repeats: ["src/wait.spec.ts"] });
  expect(await supporting()).toContain("src/wait.spec.ts");
});

test("a test always supports the change, deleted or shorter, wherever the builder put it", async () => {
  const { git, commit, set, read, everyPath, supporting } = await grouping();
  git("switch", "--quiet", "main");
  const lines = (count: number) => "expect(limit);\n".repeat(count);
  commit("Test", { "test/gone.ts": lines(3), "test/less.ts": lines(3), "test/more.ts": lines(1) });
  git("switch", "--quiet", "feature");
  git("merge", "--quiet", "main");
  git("rm", "--quiet", "test/gone.ts");
  commit("Weaken", { "test/less.ts": lines(1), "test/more.ts": lines(3) });
  const tests = ["test/gone.ts", "test/less.ts", "test/more.ts"];
  expect(await supporting()).toEqual(tests);
  await set([
    {
      title: "Lower the limit",
      core: ["src/retry.ts", "test/gone.ts"],
      sections: [{ title: "Expect less", core: ["test/less.ts"] }],
      supporting: ["test/more.ts"],
    },
  ]);
  expect(await supporting()).toEqual(tests);
  expect((await everyPath()).groups).toMatchObject([{ core: ["src/retry.ts"], sections: [] }]);
  const kinds = (await read()).files.map(({ supportKind }) => supportKind);
  expect(kinds).toEqual([null, "tests", "tests", "tests"]);
});

test("named sections keep every file once, for apps that don't know sections too", async () => {
  const { commit, set, everyPath } = await grouping();
  const names = ["a", "b", "c", "d", "e"].map((name) => `src/${name}.ts`);
  commit("Move and fix", {
    ...Object.fromEntries(names.map((path) => [path, `${path}\n`])),
    "src/a.spec.ts": "a();\n",
  });
  const sent = await set([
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
  ]);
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

test("a quick step comes first, whole, and hides no code that Git shows as changed", async () => {
  const { git, commit, set, read, everyPath, supporting } = await grouping();
  const long = Array.from({ length: 20 }, (_, index) => `export const step${index} = 1;`).join(
    "\n",
  );
  const using = (from: string) => `import { wait } from "${from}";\n${long}\n`;
  git("switch", "--quiet", "main");
  commit("Desks", {
    "app/desk.ts": using("./wait"),
    "app/desk.spec.ts": "desk();\n",
    "app/lazy.ts": `${long}\nconst open = () => import("./wait");\n`,
    "app/limit.ts": `${long}\nexport const most = 5;\n`,
    "app/old.ts": "old();\n",
    "app/wait.ts": long,
  });
  git("switch", "--quiet", "feature");
  git("merge", "--quiet", "main");
  git("mv", "app", "desks");
  git("rm", "--quiet", "--force", "desks/old.ts");
  commit("Move the desks", {
    "desks/desk.ts": using("../time/wait"),
    "desks/lazy.ts": `${long}\nconst open = () => import("../time/wait");\n`,
    "desks/limit.ts": `${long}\nexport const most = 50;\n`,
    "desks/index.ts": "export * from './desk';\nstart();\n",
    "release.yml": "deploy: production\n",
  });
  const moved = ["desks/desk.ts", "desks/lazy.ts", "desks/limit.ts", "desks/wait.ts"];
  const sent = await set([
    {
      title: "Move the desks",
      quick: true,
      sections: [
        { title: "Moved files", repeats: [...moved, "desks/index.ts"] },
        { title: "Their tests", repeats: ["desks/desk.spec.ts"] },
      ],
      repeats: ["app/old.ts", "release.yml"],
    },
    { title: "Lower the limit", core: ["src/retry.ts"] },
  ]);
  const edited = ["desks/index.ts", "desks/limit.ts", "release.yml"];
  expect(sent.edited).toEqual(edited);
  expect((await everyPath()).groups).toMatchObject([
    {
      quick: true,
      sections: [{ title: "Moved files" }, { repeats: ["desks/desk.spec.ts"] }],
    },
    { quick: false, core: ["src/retry.ts"] },
  ]);
  const left = (await read()).files.map(({ path }) => path);
  expect(left.filter((path) => !edited.includes(path) && path !== "src/retry.ts")).toEqual(
    await supporting(),
  );
});

const limit = [{ title: "Limit", core: ["src/retry.ts"] }];

const alertOf = (text: string, quote: string) => ({
  kind: "wrong",
  text,
  why: "Compared both.",
  reaction: "objects",
  path: "src/retry.ts",
  quote,
});
const fewer = alertOf("People give up sooner.", "export const limit = 3;");
const shorter = alertOf("People wait too little.", "export const wait = 50;");

test("the agent that looks for mistakes reads the lines a test lost and gained", async () => {
  const { git, commit, set, looks, looked } = await grouping();
  const checks = (check: string) => ({ "src/retry.spec.ts": `expect(limit).${check};\n` });
  git("switch", "--quiet", "main");
  commit("Test", checks("toBe(5)"));
  git("switch", "--quiet", "feature");
  git("merge", "--quiet", "main");
  commit("Weaken", checks("toBeDefined()"));
  await set(limit);
  await looked();
  expect(looks[0]).toContain(
    "### src/retry.spec.ts modified +1 -1\n-expect(limit).toBe(5);\n+expect(limit).toBeDefined();",
  );
});

test("nobody looks at a project's code before the person chooses an agent", async () => {
  const { call, set, read, looks, looked, forget, projectId } = await grouping();
  forget();
  await set(limit);
  expect((await read()).related).toMatchObject({ reading: false, surprises: null });
  expect(looks).toEqual([]);
  await call("PUT", `/projects/${projectId}`, { checker: claudeChecks });
  expect(await looked()).toMatchObject({ surprises: [] });
  expect(looks).toHaveLength(1);
});

test("a surprise stands on a changed line that Git confirms", async () => {
  const line = { why: "Compared both.", reaction: "asks", path: "src/retry.ts" };
  const { set, looks, looked, update } = await grouping(() => [
    { ...line, kind: "added", text: "Three tries now.", quote: "  export  const limit = 3;" },
    { ...line, kind: "removed", text: "Five tries are gone.", quote: "export const limit = 5;" },
    { ...line, kind: "added", text: "Made up.", quote: "export const limit = 9;" },
    { ...line, kind: "added", text: "Other file.", quote: "x", path: "../secret.txt" },
    { ...line, kind: "added", text: "Of course.", quote: "x", reaction: "shrugs" },
  ]);
  await update({ asked: "Try less often." });
  await set(limit);
  expect((await looked()).surprises).toMatchObject([
    { text: "Three tries now.", side: "after", line: 1 },
    { text: "Five tries are gone.", side: "before", line: 1 },
  ]);
  expect(looks[0]).toContain("<request>\nTry less often.\n</request>");
});

test("the agent that looks checks what the builder claims", async () => {
  const { set, call, id, looks, looked } = await grouping();
  await call("POST", `/topics/${id}/claims`, { claims: [limitClaim] });
  await set(limit);
  await looked();
  expect(looks[0]).toContain(
    "<claims>\n- Retries stop at 3. The limit went from 5 to 3. (src/retry.ts:1-1)\n</claims>",
  );
});

test("each commit is looked at once, and a look that failed can be asked for again", async () => {
  const answers: unknown[] = [[], undefined, []];
  const { set, call, at, commit, looks, looked, follow } = await grouping(() => answers.shift());
  await set(limit);
  const { surprisesAt } = await looked();
  await set(limit);
  await looked();
  expect(looks).toHaveLength(1);
  const headSha = commit("Wait longer", { "src/wait.ts": "export const wait = 200;\n" });
  await follow();
  expect(await looked()).toMatchObject({ current: false, surprisesAt, other: ["src/wait.ts"] });
  expect((await call("POST", `${at}/read`)).status).toBe(204);
  expect((await looked()).surprisesAt).toBe(headSha);
  expect(looks).toHaveLength(3);
});

test("nobody looks at a review until it is handed over", async () => {
  const { set, looks, looked, update } = await grouping();
  await update({ draft: true });
  await set(limit);
  await looked();
  expect(looks).toEqual([]);
  await update({ draft: false });
  await vi.waitFor(() => expect(looks).toHaveLength(1));
});

async function alerting(deliver: DaemonContext["deliver"] = async () => ({ status: "delivered" })) {
  const told: string[] = [];
  let lines: object[] = [fewer];
  const grouped = await grouping(() => lines, {
    deliver: async (target, text, cwd, project) => {
      told.push(text);
      return deliver(target, text, cwd, project);
    },
  });
  const { call, id, set, follow, commit, looked } = grouped;
  await set(limit);
  await looked();
  const comments = async () =>
    topicDetailSchema.parse(await (await call("GET", `/topics/${id}`)).json()).comments;
  const change = (comment: string, body: object) =>
    call("PATCH", `/topics/${id}/comments/${comment}`, body);
  return {
    ...grouped,
    told,
    comments,
    answer: (comment: string) =>
      call("POST", `/topics/${id}/comments/${comment}/reply`, { body: "It's what was asked for." }),
    change,
    lookAgain: async (wait: number, next: object[]) => {
      lines = next;
      commit("Wait less", {
        "src/retry.ts": `export const limit = 3;\nexport const wait = ${wait};\n`,
      });
      await follow();
      return looked();
    },
  };
}

test("the agent that built a change says what it thinks of an alert, and only then the person decides", async () => {
  const { told, looked, comments, answer, change, call, id } = await alerting();
  const [{ comment } = {}] = (await looked()).surprises ?? [];
  expect(told).toEqual([expect.stringContaining("Change no code for an alert")]);
  expect(told[0]).toContain("  People give up sooner.\n  How it knows: Compared both.");
  await answer(comment!);
  expect(await comments()).toMatchObject([
    {
      id: comment,
      target: { on: "lines", path: "src/retry.ts", startLine: 1, excerpt: fewer.quote },
      messages: [{ body: fewer.text }, { by: "agent", body: "It's what was asked for." }],
    },
  ]);
  expect((await comments())[0]).not.toHaveProperty("unseen");
  await change(comment!, { body: "Fix it" });
  await call("POST", `/topics/${id}/send`, { commentIds: [comment] });
  expect(told[1]).toContain(
    "  Alert: People give up sooner.\n  You: It's what was asked for.\n  Reviewer: Fix it",
  );
  expect(told[1]).not.toContain("Change no code");
});

test("an alert that nobody could be asked about stands alone", async () => {
  const { looked, comments } = await alerting(async () => ({ status: "copy_only" }));
  const { surprises } = await looked();
  expect(surprises).toMatchObject([{ text: fewer.text }]);
  expect(surprises?.[0]).not.toHaveProperty("comment");
  expect(await comments()).toEqual([]);
});

test("a look leaves out what the builder already asks the person", async () => {
  const { looks, looked, call, id, lookAgain } = await alerting();
  await looked();
  const question = {
    question: "Should people give up sooner?",
    choices: ["Yes", "No"],
    recommended: "Yes",
  };
  expect((await call("POST", `/topics/${id}/questions`, question)).status).toBe(200);
  await lookAgain(50, []);
  expect(looks[1]).toContain("<questions>\n- Should people give up sooner?\n</questions>");
});

test("the next look asks only about what is new, and drops what was fixed or left", async () => {
  const { told, looks, looked, comments, answer, change, lookAgain } = await alerting();
  const [{ comment: first } = {}] = (await looked()).surprises ?? [];
  await answer(first!);
  const again = await lookAgain(50, [{ ...fewer, text: "Fewer tries.", raised: first }, shorter]);
  expect(looks[1]).toContain(
    `- ${first}: People give up sooner.\n  Its builder: It's what was asked for.`,
  );
  expect(again.surprises).toMatchObject([{ comment: first }, { text: shorter.text }]);
  expect(told).toHaveLength(2);
  expect(told[1]).not.toContain("Fewer tries.");

  await change(first!, { done: true });
  const last = await lookAgain(100, [{ ...fewer, raised: first }]);
  expect(looks[2]).toContain("The person knows this and leaves it as it is.");
  expect(last.surprises).toEqual([]);
  expect((await comments()).map(({ id }) => id)).toEqual([first]);
  expect(told).toHaveLength(2);
});
