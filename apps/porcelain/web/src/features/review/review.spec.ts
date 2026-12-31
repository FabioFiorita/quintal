import {
  claimsToRead,
  describeGroup,
  groupMarks,
  onePageWith,
  reviewOf,
  stepsAround,
} from "@porcelain/client";
import { changesSchema, type Claim, claimSchema, evidenceSchema } from "@porcelain/contracts";
import { translator } from "@porcelain/i18n";
import { expect, test } from "vitest";

const topicId = "00000000-0000-0000-0000-000000000000";
const at = "2026-01-05T09:00:00.000Z";
const file = (path: string, more = {}) => ({
  path,
  oldPath: null,
  status: "modified",
  additions: 4,
  deletions: 1,
  binary: false,
  ...more,
});
const claim = (id: string, ...paths: string[]) => claimIn("proven", id, ...paths);
const claimIn = (status: Claim["status"], id: string, ...paths: string[]) =>
  claimSchema.parse({
    id,
    topicId,
    title: id,
    statement: id,
    status,
    citations: paths.map((path) => ({ path, startLine: 1, endLine: 1, excerpt: "", note: "" })),
    verdictNote: "",
    checkedAt: null,
    checkedHeadSha: null,
    sortOrder: 0,
    createdAt: at,
    updatedAt: at,
  });
const clip = (id: string) =>
  evidenceSchema.parse({ id, topicId, kind: "metric", title: id, sortOrder: 0 });

const changes = changesSchema.parse({
  scope: "topic",
  baseSha: "a".repeat(40),
  headSha: "b".repeat(40),
  files: [
    file("src/hold.ts", { reviewed: true }),
    file("src/retry.ts"),
    file("test/hold.test.ts", { supporting: true, supportKind: "tests" }),
    file("test/old.test.ts", { supporting: true, status: "deleted", supportKind: "tests" }),
    file("docs/hold.md", { supporting: true, supportKind: "docs" }),
  ],
  related: {
    groups: [
      { title: "Hold", core: ["src/hold.ts"], repeats: ["test/hold.test.ts"], evidence: ["slow"] },
      { title: "Retry", core: ["src/retry.ts"], repeats: ["test/old.test.ts"], evidence: [] },
      { title: "Guide", core: [], repeats: ["docs/hold.md"], evidence: ["guide"] },
    ],
    other: [],
    reading: false,
    current: true,
  },
});

const language = { t: translator("en"), locale: "en" } as const;
const review = reviewOf(
  language,
  {
    claims: [
      claim("one-change", "src/hold.ts", "test/hold.test.ts"),
      claim("two-changes", "src/hold.ts", "src/retry.ts"),
      claim("only-docs", "docs/hold.md"),
      claim("unchanged-code", "src/seats.ts"),
    ],
    evidence: [clip("slow"), clip("guide"), clip("loose")],
  },
  changes,
  {
    order: "related",
    shown: "all",
    find: "",
    open: undefined,
    unfolded: new Set(),
  },
);

const idsIn = (key: string | undefined) => {
  const { claims, evidence } = review.attachedTo(key);
  return [...claims, ...evidence].map(({ id }) => id);
};

test("every claim and recording has one place, whatever its change is made of", () => {
  const [hold, retry, guide] = review.groups;
  expect(idsIn(hold?.key)).toEqual(["one-change", "slow"]);
  expect(idsIn(retry?.key)).toEqual([]);
  expect(idsIn(guide?.key)).toEqual(["only-docs", "guide"]);
  expect(idsIn(undefined)).toEqual(["two-changes", "unchanged-code", "loose"]);
  expect(review.inOrder.evidence.map(({ id }) => id)).toEqual(["slow", "guide", "loose"]);
});

test("claims are read doubts first, and the steps between them reach every one", () => {
  const claims = [
    claim("fine", "src/hold.ts"),
    claimIn("unchecked", "new", "src/hold.ts"),
    claimIn("stale", "moved", "src/hold.ts"),
    claimIn("doubt", "wrong", "src/hold.ts"),
    claimIn("doubt", "worse", "src/hold.ts"),
  ];
  const { claims: read, waiting } = claimsToRead(claims);
  expect(read.map(({ id }) => id)).toEqual(["wrong", "worse", "moved", "new", "fine"]);
  expect(waiting).toBe(3);
  const marks = groupMarks(language, { claims, evidence: [clip("slow")] });
  expect(marks.map(({ words }) => words)).toEqual([
    "2 doubts",
    "1 to look at again",
    "2 claims",
    "1 measurement",
  ]);
  expect(stepsAround({ claims, evidence: [] }, { claim: "moved" }, "claim")).toEqual({
    at: 3,
    total: 5,
    previous: "worse",
    next: "new",
  });
});

test("the measurements share one page, which counts as one step between the pictures", () => {
  const picture = (id: string) =>
    evidenceSchema.parse({ id, topicId, kind: "picture", title: id, sortOrder: 0 });
  const evidence = [picture("old"), clip("speed"), picture("new"), clip("size")];
  const from = (id: string) => stepsAround({ claims: [], evidence }, { evidence: id }, "evidence");
  expect(onePageWith(evidence, evidence[3]!).map(({ id }) => id)).toEqual(["size", "speed"]);
  expect(onePageWith(evidence, evidence[2]!).map(({ id }) => id)).toEqual(["new"]);
  expect(from("size")).toEqual({ at: 2, total: 3, previous: "old", next: "new" });
  expect(from("new")).toEqual({ at: 3, total: 3, previous: "speed", next: undefined });
});

test("progress counts whole changes and only the files with code", () => {
  expect(review.words).toMatchObject({
    progress: "1 of 3 changes reviewed",
    files: "1 of 2 code files",
  });
});

function partsOf(files: readonly object[], group: object, unfolded: string[] = []) {
  const related = { ...changes.related, groups: [{ title: "Hold", core: [], ...group }] };
  const given = changesSchema.parse({ ...changes, files, related });
  const [only] = reviewOf(language, { claims: [], evidence: [] }, given, {
    order: "related",
    shown: "all",
    find: "",
    open: undefined,
    unfolded: new Set(unfolded.map((key) => `0 Hold ${key}`)),
  }).groups;
  return describeGroup(language, only!).parts.map(({ words, heading, note, folds, drawn }) => [
    [heading ?? words, note].filter(Boolean).join(", "),
    folds,
    drawn.length,
  ]);
}

const named = (start: string, count: number, more = {}) =>
  Array.from({ length: count }, (_, index) => file(`${start}${index}.ts`, more));
const pathsIn = (files: readonly { path: string }[]) => files.map(({ path }) => path);

test("supporting files fold inside a change, sorted by kind, and a long kind folds again", () => {
  const backs = (path: string, supportKind: string, status = "modified") =>
    file(path, { supporting: true, supportKind, status });
  const files = [
    file("src/hold.ts"),
    backs("AGENTS.md", "agents"),
    ...["a", "b", "c"].map((name) => backs(`test/${name}.test.ts`, "tests")),
    backs("test/d.test.ts", "tests", "deleted"),
  ];
  expect(partsOf(files, { core: pathsIn(files) }, ["supporting"])).toEqual([
    ["1 file", false, 1],
    ["5 supporting files, 1 test removed", true, 0],
    ["4 tests", true, 0],
    ["1 agent file", false, 1],
  ]);
  const docs = files.slice(1, 2);
  expect(partsOf(docs, { core: pathsIn(docs) })).toEqual([["Supporting files", false, 1]]);
});

test("each repeated edit gets its own row", () => {
  const [adapter, imports, fix] = [named("adapter/", 7), named("imports/", 15), named("fix/", 2)];
  const files = [...adapter, ...imports, ...fix];
  const repeats = (title: string, some: readonly { path: string }[]) => ({
    title,
    repeats: pathsIn(some),
  });
  expect(
    partsOf(files, {
      core: pathsIn(fix),
      sections: [repeats("Swap the adapter", adapter), repeats("Update imports", imports)],
    }),
  ).toEqual([
    ["Read first", false, 2],
    ["Swap the adapter", true, 0],
    ["Update imports", true, 0],
  ]);
});

test("the reader starts at a folded quick step, and marking it leads to the next step", () => {
  const quick = (title: string, path: string) => ({ title, quick: true, repeats: [path] });
  const moved = { status: "renamed", supporting: true };
  const steps = changesSchema.parse({
    ...changes,
    files: [file("a.ts", moved), file("b.ts", moved), file("c.ts")],
    related: {
      groups: [quick("Move a", "a.ts"), quick("Move b", "b.ts"), { title: "Fix", core: ["c.ts"] }],
      other: [],
      reading: false,
      current: true,
    },
  });
  const view = { order: "related", shown: "all", find: "", open: undefined } as const;
  const about = { claims: [], evidence: [] };
  const { files, nextAfter } = reviewOf(language, about, steps, { ...view, unfolded: new Set() });
  expect(pathsIn(files)).toEqual(["a.ts", "b.ts", "c.ts"]);
  expect(nextAfter("a.ts", files.slice(0, 1))?.path).toBe("b.ts");
});
