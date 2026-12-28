import { createPorcelainClient, type PorcelainClient } from "@porcelain/client";
import type { Changes, Citation, Claim, Delivery, Project, Topic } from "@porcelain/contracts";
import { daemonAddress } from "@/connection.ts";
import type { useLanguage } from "@/language.tsx";
import { filesIn, knownLines, parsePatch } from "@/ui/code/patch.pure.ts";
import patch from "./teahouse.patch?raw";

export const sampleTopicId = "sample";
export const falseClaimId = "once";

type Translate = ReturnType<typeof useLanguage>["t"];

const headSha = "4e1c0a7d52b9";
const baseSha = "b7f20c91e6a3";
const at = "2026-01-05T12:00:00.000Z";

const project: Project = {
  id: "teahouse",
  name: "Corner Teahouse",
  repoPath: "~/code/teahouse",
  syncMode: "local_only",
  cloudCopy: false,
  defaultBranch: "main",
  machineId: "sample",
  createdAt: at,
  updatedAt: at,
};

const files = parsePatch(patch).map(({ path, hunks }) => {
  const rows = hunks.flatMap((hunk) => hunk.rows);
  const count = (kind: "added" | "removed") => rows.filter((row) => row.kind === kind).length;
  const isNew = rows.every(({ kind }) => kind === "added");
  return {
    file: {
      path,
      oldPath: null,
      status: isNew ? ("added" as const) : ("modified" as const),
      additions: count("added"),
      deletions: count("removed"),
      binary: false,
      fingerprint: path,
      reviewed: false,
    },
    patch: filesIn(patch).find((part) => part.includes(` b/${path}\n`)) ?? "",
    before: isNew ? null : knownLines(hunks, "before"),
    after: knownLines(hunks, "after"),
  };
});

const cite = (path: string, startLine: number, endLine: number, note: string): Citation => ({
  path,
  startLine,
  endLine,
  excerpt: "",
  note,
});

function claimsIn(t: Translate): Claim[] {
  const claim = (
    id: string,
    words: Pick<Claim, "title" | "statement" | "verdictNote">,
    citations: Citation[],
    sortOrder: number,
  ): Claim => ({
    id,
    topicId: sampleTopicId,
    ...words,
    citations,
    sortOrder,
    status: "proven",
    checkedAt: at,
    checkedHeadSha: headSha,
  });
  return [
    claim(
      "remembers",
      {
        title: t("sample.remembers"),
        statement: t("sample.remembers.statement"),
        verdictNote: t("sample.remembers.verdict"),
      },
      [
        cite("src/orders.ts", 5, 5, t("sample.remembers.field")),
        cite("src/refunds/refund.ts", 8, 8, t("sample.remembers.save")),
      ],
      0,
    ),
    {
      ...claim(
        falseClaimId,
        {
          title: t("sample.once"),
          statement: t("sample.once.statement"),
          verdictNote: "",
        },
        [
          cite("src/refunds/refund.ts", 6, 8, t("sample.once.order")),
          cite("test/refund.test.ts", 6, 7, t("sample.once.test")),
        ],
        1,
      ),
      status: "unchecked",
      checkedAt: null,
      checkedHeadSha: null,
    },
    claim(
      "explains",
      {
        title: t("sample.explains"),
        statement: t("sample.explains.statement"),
        verdictNote: t("sample.explains.verdict"),
      },
      [cite("src/refunds/refund-button.ts", 5, 5, t("sample.explains.line"))],
      2,
    ),
  ];
}

export function createSampleClient(t: Translate): PorcelainClient {
  const topic: Topic = {
    id: sampleTopicId,
    projectId: project.id,
    slug: "refund-once",
    title: t("sample.title"),
    summary: t("sample.summary"),
    branch: "refund-once",
    baseRef: "main",
    worktreePath: null,
    checkedOutBranch: null,
    prNumber: null,
    prUrl: null,
    prTitle: null,
    status: "open",
    agentTarget: { kind: "copy" },
    version: 1,
    headSha,
    createdAt: at,
    updatedAt: at,
  };
  let claims = claimsIn(t);
  let deliveries: Delivery[] = [];
  const reviewed = new Set<string>();

  function changeClaim(claimId: string, change: (claim: Claim) => Partial<Claim>) {
    claims = claims.map((claim) => (claim.id === claimId ? { ...claim, ...change(claim) } : claim));
    return claims.find(({ id }) => id === claimId)!;
  }

  const check = (claimId: string) =>
    changeClaim(claimId, () => ({
      checkedAt: new Date().toISOString(),
      checkedHeadSha: headSha,
      ...(claimId === falseClaimId
        ? { status: "doubt" as const, verdictNote: t("sample.once.verdict") }
        : {}),
    }));

  const groups = (): Changes["groups"] => {
    const taken = new Set<string>();
    return claims.map(({ id, title, citations }) => {
      const paths = [...new Set(citations.map(({ path }) => path))].filter(
        (path) => !taken.has(path),
      );
      for (const path of paths) taken.add(path);
      return { title, claimId: id, paths };
    });
  };

  return {
    ...createPorcelainClient({ address: daemonAddress }),
    projects: async () => ({ projects: [project] }),
    topic: async () => ({ topic, project, explainers: [], claims, evidence: [] }),
    media: async () => "",
    recheck: async (_topicId, claimIds = []) => ({
      results: claimIds.map((id) => ({ claim: check(id), checkedBy: null, problem: null })),
    }),
    decide: async (_topicId, claimId, { choice, note }) =>
      changeClaim(claimId, () => ({
        decision: {
          choice,
          note,
          headSha,
          outdated: false,
          decidedAt: new Date().toISOString(),
        },
      })),
    undecide: async (_topicId, claimId) => changeClaim(claimId, () => ({ decision: undefined })),
    deliveries: async () => ({ deliveries }),
    send: async () => {
      const decided = claims.flatMap(({ title, decision }) =>
        decision ? [`- ${title}\n  ${t(`decision.${decision.choice}`)}. ${decision.note}`] : [],
      );
      const createdAt = new Date().toISOString();
      const delivery: Delivery = {
        id: createdAt,
        topicId: sampleTopicId,
        deliveredVia: "copy",
        status: "copy_only",
        copyText: [topic.title, ...decided].join("\n"),
        createdAt,
        deliveredAt: null,
      };
      deliveries = [delivery, ...deliveries];
      return delivery;
    },
    changes: async (_topicId, scope) => ({
      scope,
      baseSha,
      headSha,
      files:
        scope === "working"
          ? []
          : files.map(({ file }) => ({ ...file, reviewed: reviewed.has(file.path) })),
      groups: groups(),
    }),
    reviewFiles: async (_topicId, { files: marked, reviewed: isReviewed }) => {
      for (const { path } of marked) {
        if (isReviewed) reviewed.add(path);
        else reviewed.delete(path);
      }
    },
    fileDiff: async (_topicId, _scope, path) => {
      const found = files.find(({ file }) => file.path === path)!;
      return { ...found, tooLarge: false };
    },
    file: async (_topicId, path) => {
      const content = files.find(({ file }) => file.path === path)?.after ?? "";
      return { path, content, hash: "sample" };
    },
  };
}
