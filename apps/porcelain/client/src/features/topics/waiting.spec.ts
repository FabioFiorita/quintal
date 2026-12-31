import { type ListedTopic, topicsSchema } from "@porcelain/contracts";
import { expect, test } from "vitest";
import { waitsForReview } from "@porcelain/contracts/rules";
import { inbox, nextToReview, reviewFirst, topicMark } from "./waiting.ts";

const idOf = (name: string) => `00000000-0000-4000-8000-0000000000${name}`;
const at = "2026-01-05T09:00:00.000Z";

const listed = (named: Record<string, Partial<ListedTopic>>) =>
  topicsSchema.parse({
    topics: Object.entries(named).map(([name, more]) => ({
      id: idOf(name),
      projectId: idOf("00"),
      slug: `topic-${name}`,
      title: name,
      branch: "main",
      baseRef: "main",
      worktreePath: null,
      prNumber: null,
      prUrl: null,
      prTitle: null,
      status: "open",
      agentTarget: { kind: "copy" },
      version: 1,
      headSha: "abcdef1",
      createdAt: at,
      updatedAt: at,
      claims: { unchecked: 0, proven: 0, doubt: 0, stale: 0 },
      ...more,
    })),
  }).topics;

const doubt = { unchecked: 0, proven: 0, doubt: 1, stale: 0 };

test("a review follows the one to read before it, and drafts wait for nobody", () => {
  const topics = listed({
    11: { after: idOf("12") },
    12: { after: idOf("14") },
    13: { draft: true, claims: doubt },
    14: {},
    15: { claims: doubt },
    16: { after: idOf("99") },
    17: { after: idOf("18") },
    18: { after: idOf("17") },
  });
  expect(
    reviewFirst(topics)
      .map(({ title }) => title)
      .join(" "),
  ).toBe("15 14 12 11 16 13 17 18");
  expect(topics.filter(waitsForReview).map(({ title }) => title)).toEqual(["15"]);
});

test("the next review is ready, in the same project and not started", () => {
  const topics = listed({
    11: {},
    12: { after: idOf("11"), draft: true },
    13: { after: idOf("11"), started: true },
    14: { projectId: idOf("01") },
    15: { archivedAt: at },
    16: { merged: true },
    17: { status: "approved" },
    18: {},
  });
  expect(nextToReview(topics, idOf("11"))?.title).toBe("18");
  expect(nextToReview(topics, idOf("18"))?.title).toBe("11");
  expect(nextToReview(topics, idOf("14"))).toBeUndefined();
  expect(nextToReview(topics, idOf("99"))).toBeUndefined();
});

test("a review whose doubts are all answered waits for nobody and isn't all proven", () => {
  const proven = { unchecked: 0, proven: 2, doubt: 0, stale: 0 };
  const topics = listed({ 11: { claims: proven, answeredDoubts: 1 }, 12: { claims: proven } });
  expect(topics.map(topicMark)).toEqual([undefined, "proven"]);
  expect(topics.filter(waitsForReview)).toEqual([]);
});

test("the inbox starts with what needs somebody, and keeps a review in place while it can be undone", () => {
  const news = { asked: [], answered: ["a"], failed: [] };
  const topics = listed({
    11: {},
    12: { news },
    13: { claims: doubt, archivedAt: at },
    14: { archivedAt: at },
    15: { claims: doubt },
  });
  const titles = (justArchived?: string) =>
    Object.values(inbox(topics, justArchived)).map((part) => part.map(({ title }) => title));
  expect(titles()).toEqual([["15", "12"], ["11"], ["13", "14"]]);
  expect(titles(idOf("13"))).toEqual([["13", "15", "12"], ["11"], ["14"]]);
});
