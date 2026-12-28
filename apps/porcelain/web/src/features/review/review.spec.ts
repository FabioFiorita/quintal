import {
  claimsToRead,
  describeGroup,
  distinctTitles,
  groupMarks,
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
    file("test/old.test.ts", { status: "deleted", supportKind: "tests" }),
    file("docs/hold.md", { supporting: true, supportKind: "docs" }),
  ],
  groups: [],
  related: {
    groups: [
      { title: "Hold", core: ["src/hold.ts"], repeats: ["test/hold.test.ts"], evidence: ["slow"] },
      { title: "Retry", core: ["src/retry.ts"], repeats: ["test/old.test.ts"], evidence: [] },
      { title: "Guide", core: [], repeats: ["docs/hold.md"], evidence: ["guide"] },
    ],
    other: [],
    madeBy: null,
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
      claim("hidden-change", "docs/hold.md"),
      claim("unchanged-code", "src/seats.ts"),
    ],
    evidence: [clip("slow"), clip("guide"), clip("loose")],
  },
  changes,
  {
    order: "related",
    supporting: "hidden",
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

test("every claim and recording has one place, and none disappears with a hidden change", () => {
  const [hold, retry] = review.groups;
  expect(idsIn(hold?.key)).toEqual(["one-change", "slow"]);
  expect(idsIn(retry?.key)).toEqual([]);
  expect(idsIn(undefined)).toEqual([
    "two-changes",
    "hidden-change",
    "unchanged-code",
    "guide",
    "loose",
  ]);
});

test("claims are read doubts first, and a mark on a change steps through the ones that ask", () => {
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
    "1 measurement",
  ]);
  const homes = [{ key: "hold", title: "Hold", path: "src/hold.ts", claims, evidence: [] }];
  expect(stepsAround(homes, { list: "changes", claim: "wrong" }, "claim")).toMatchObject({
    at: 1,
    total: 3,
    previous: undefined,
    next: "worse",
  });
});

test("progress counts whole changes, and a deleted test is never hidden", () => {
  expect(review.words).toMatchObject({
    progress: "1 of 2 changes reviewed",
    files: "1 of 3 code files",
    supporting: "2 hidden: 1 test, 1 doc",
  });
  expect(review.files.map(({ path }) => path)).toContain("test/old.test.ts");
});

function sortedInto(files: readonly object[], unfolded: ReadonlySet<string>) {
  const paths = files.map((one) => (one as { path: string }).path);
  const related = { ...changes.related, groups: [{ title: "Hold", core: paths }] };
  const given = changesSchema.parse({ ...changes, files, related });
  return reviewOf(language, { claims: [], evidence: [] }, given, {
    order: "related",
    supporting: "shown",
    shown: "all",
    find: "",
    open: undefined,
    unfolded,
  }).groups;
}

test("supporting files fold inside a change, unless the whole branch is supporting files", () => {
  const shown = {
    order: "folders",
    supporting: "shown",
    shown: "all",
    find: "",
    open: undefined,
    unfolded: new Set<string>(),
  } as const;
  const drawnIn = (files: typeof changes.files) =>
    reviewOf(language, { claims: [], evidence: [] }, { ...changes, files }, shown).files.map(
      ({ path }) => path,
    );
  expect(drawnIn(changes.files)).toEqual(["src/hold.ts", "src/retry.ts", "test/old.test.ts"]);
  const docs = changes.files.filter(({ supporting }) => supporting);
  expect(drawnIn(docs)).toEqual(["test/hold.test.ts", "docs/hold.md"]);
});

test("an opened row of supporting files is sorted by kind, and a long kind folds again", () => {
  const backs = (path: string, supportKind: string) =>
    file(path, { supporting: true, supportKind });
  const files = [
    file("src/hold.ts"),
    backs("AGENTS.md", "agents"),
    ...["a", "b", "c", "d"].map((name) => backs(`test/${name}.test.ts`, "tests")),
  ];
  const [group] = sortedInto(files, new Set(["0 Hold supporting"]));
  const { parts } = describeGroup(language, group!);
  expect(
    parts.map(({ words, heading, folds, drawn }) => [heading ?? words, folds, drawn.length]),
  ).toEqual([
    ["1 file", false, 1],
    ["5 supporting files", true, 0],
    ["4 tests", true, 0],
    ["1 agent file", false, 1],
  ]);
});

test("titles drop the start they share, and only that", () => {
  const titles = distinctTitles([
    { id: "1", title: "Seats: keep them" },
    { id: "2", title: "Seats: free them" },
    { id: "3", title: "Maps: a scale bar" },
  ]);
  expect([...titles.values()]).toEqual([
    { shared: "Seats", own: "keep them" },
    { shared: "Seats", own: "free them" },
    { shared: "", own: "Maps: a scale bar" },
  ]);
});
