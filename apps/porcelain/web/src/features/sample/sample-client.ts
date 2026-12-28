import { createPorcelainClient, type PorcelainClient } from "@porcelain/client";
import {
  protocolVersion,
  type Changes,
  type Citation,
  type Claim,
  type Comment,
  type CommitDetail,
  type Delivery,
  type HistoryAnswer,
  type Project,
  type Topic,
  type TopicDetail,
} from "@porcelain/contracts";
import { daemonAddress } from "@/connection.ts";
import type { useLanguage } from "@/language.tsx";
import { filesIn, knownLines, parsePatch } from "@porcelain/contracts/rules";
import patch from "./teahouse.patch?raw";

export const sampleTopicId = "sample";
export const falseClaimId = "once";

export interface SampleAdditions extends Pick<TopicDetail, "explainers" | "evidence"> {
  readonly earlier: readonly Pick<CommitDetail, "commit" | "patch">[];
  readonly history: readonly HistoryAnswer[];
}

const nothingMore: SampleAdditions = { explainers: [], evidence: [], earlier: [], history: [] };

type Translate = ReturnType<typeof useLanguage>["t"];

const headSha = "4e1c0a7d52b9";
const baseSha = "b7f20c91e6a3";
const at = "2026-01-05T12:00:00.000Z";

const teahouse: Project = {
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

const filesOf = (text: string) =>
  parsePatch(text).map(({ path, hunks }) => {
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
      },
      patch: filesIn(text).find((part) => part.includes(` b/${path}\n`)) ?? "",
      before: isNew ? null : knownLines(hunks, "before"),
      after: knownLines(hunks, "after"),
    };
  });

const files = filesOf(patch).map(({ file, ...rest }) => ({
  ...rest,
  file: {
    ...file,
    fingerprint: file.path,
    reviewed: false,
    supporting: file.path.startsWith("test/"),
    supportKind: file.path.startsWith("test/") ? ("tests" as const) : null,
    moved: null,
  },
}));

const commitOf = ({ commit, patch: text }: SampleAdditions["earlier"][number]): CommitDetail => ({
  commit,
  patch: text,
  files: filesOf(text).map(({ file }) => file),
  tooLarge: false,
});

const change = commitOf({
  commit: {
    sha: headSha,
    author: "Coding agent",
    authoredAt: at,
    subject: "Refund an order only once",
    body: "",
  },
  patch,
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

const changedIn = <Kept extends { readonly id: string }>(
  items: readonly Kept[],
  id: string,
  change: (item: Kept) => Partial<Kept>,
) => items.map((item) => (item.id === id ? { ...item, ...change(item) } : item));

export function createSampleClient(t: Translate, additions = nothingMore): PorcelainClient {
  const { explainers, evidence } = additions;
  const commits = [change, ...additions.earlier.map(commitOf)];
  const topic: Topic = {
    id: sampleTopicId,
    projectId: teahouse.id,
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
  let project = teahouse;
  let history = [...additions.history];
  let claims = claimsIn(t);
  let deliveries: Delivery[] = [];
  let comments: Comment[] = [];
  const reviewed = new Set<string>();

  function changeClaim(claimId: string, change: (claim: Claim) => Partial<Claim>) {
    claims = changedIn(claims, claimId, change);
    return claims.find(({ id }) => id === claimId)!;
  }

  function changeComment(commentId: string, change: (comment: Comment) => Partial<Comment>) {
    comments = changedIn(comments, commentId, change);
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

  const related: Changes["related"] = {
    groups: [
      {
        title: t("sample.remembers"),
        summary: t("sample.remembers.statement"),
        core: ["src/refunds/refund.ts", "src/orders.ts"],
        repeats: ["test/refund.test.ts"],
        sections: [],
        evidence: evidence.map(({ id }) => id),
      },
      {
        title: t("sample.explains"),
        summary: t("sample.explains.statement"),
        core: ["src/refunds/refund-button.ts"],
        repeats: [],
        sections: [],
        evidence: [],
      },
    ],
    other: [],
    madeBy: null,
    current: true,
  };

  return {
    ...createPorcelainClient({ address: daemonAddress }),
    projects: async () => ({ projects: [project] }),
    topic: async () => ({ topic, project, explainers, claims, evidence, comments }),
    media: async () => "",
    machine: async () => ({
      id: "sample",
      name: t("sample.machine"),
      protocolVersion,
      tools: {
        claude: { version: "2.1.0", signedIn: true },
        codex: { version: null, signedIn: false },
      },
      cloud: false,
    }),
    updateProject: async (_projectId, { syncMode }) => {
      project = { ...project, syncMode: syncMode ?? project.syncMode };
      return project;
    },
    log: async () => ({ commits: commits.map(({ commit }) => commit), hasMore: false }),
    commitDetail: async (_topicId, sha) =>
      commits.find(({ commit }) => commit.sha.startsWith(sha))!,
    history: async () => ({ history }),
    askHistory: async (_topicId, asked) => {
      const answer: HistoryAnswer = {
        ...asked,
        id: String(history.length),
        topicId: sampleTopicId,
        headSha,
        answer: null,
        citations: commits.map(({ commit: { body: _body, ...commit } }) => ({
          ...commit,
          kind: "commit" as const,
          mark: commit.sha,
          note: "",
        })),
        answeredBy: null,
        problem: null,
        askedAt: new Date().toISOString(),
      };
      history = [answer, ...history];
      return answer;
    },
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
    addComment: async (_topicId, { target, body }) => {
      const writtenAt = new Date().toISOString();
      const comment: Comment = {
        id: `comment-${comments.length + 1}`,
        topicId: sampleTopicId,
        target,
        headSha,
        messages: [{ by: "person", body, writtenAt }],
        done: false,
        createdAt: writtenAt,
      };
      comments = [...comments, comment];
      return comment;
    },
    changeComment: async (_topicId, commentId, { body, done = false }) => {
      changeComment(commentId, ({ messages }) => ({
        done,
        messages: body ? [{ by: "person", body, writtenAt: new Date().toISOString() }] : messages,
      }));
      return comments.find(({ id }) => id === commentId)!;
    },
    deliveries: async () => ({ deliveries }),
    send: async (_topicId, { commentIds }) => {
      const said = comments.filter(({ id }) => commentIds?.includes(id));
      const decided = commentIds
        ? []
        : claims.flatMap(({ title, decision }) =>
            decision ? [`- ${title}\n  ${t(`decision.${decision.choice}`)}. ${decision.note}`] : [],
          );
      const createdAt = new Date().toISOString();
      const delivery: Delivery = {
        id: createdAt,
        topicId: sampleTopicId,
        deliveredVia: "copy",
        status: "copy_only",
        copyText: [
          topic.title,
          ...decided,
          ...said.flatMap(({ messages }) => messages.map(({ body }) => body)),
        ].join("\n"),
        createdAt,
        deliveredAt: null,
      };
      deliveries = [delivery, ...deliveries];
      for (const { id } of said) {
        changeComment(id, ({ messages }) => ({
          messages: messages.map((message) => ({ ...message, sentAt: createdAt })),
        }));
      }
      if (!commentIds) {
        for (const { id, decision } of claims) {
          if (!decision) continue;
          changeClaim(id, () => ({ decision: { ...decision, releasedAt: createdAt } }));
        }
      }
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
      related,
    }),
    groupChanges: async () => ({ groups: [], other: [], ignored: [], problem: null }),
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
