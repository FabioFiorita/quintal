import { createPorcelainClient, type PorcelainClient } from "@porcelain/client";
import {
  protocolVersion,
  type Changes,
  type Citation,
  type Claim,
  type Comment,
  type CommitDetail,
  type Delivery,
  type Project,
  type ProjectSamples,
  type Topic,
} from "@porcelain/contracts";
import { filesIn, knownLines, parsePatch } from "@porcelain/contracts/rules";
import { patch } from "./teahouse.ts";

export const sampleTopicId = "sample";
export const falseClaimId = "once";

const headSha = "4e1c0a7d52b9";
const baseSha = "b7f20c91e6a3";
const at = "2026-01-05T12:00:00.000Z";

const teahouse: Project = {
  id: "teahouse",
  name: "Corner Teahouse",
  repoPath: "~/code/teahouse",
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
  },
}));

const contentOf = (path: string) => files.find(({ file }) => file.path === path)?.after ?? "";

const samples: ProjectSamples = {
  area: "The refunds",
  areas: [],
  headSha,
  madeBy: "claude",
  lookedAt: at,
  samples: [
    {
      part: "Refund step",
      text: "Asks the bank, then saves what it answered.",
      path: "src/refunds/refund.ts",
      startLine: 4,
      endLine: 10,
      opening: "export async function refund(order: Order) {",
      alike: [
        { path: "src/refunds/refund-button.ts", differs: null },
        { path: "src/orders.ts", differs: "Saves without asking" },
      ],
    },
  ],
};

const change: CommitDetail = {
  commit: {
    sha: headSha,
    author: "Coding agent",
    authoredAt: at,
    subject: "Refund an order only once",
    body: "",
  },
  patch,
  files: files.map(({ file }) => file),
  tooLarge: false,
};

const cite = (path: string, startLine: number, endLine: number, note: string): Citation => ({
  path,
  startLine,
  endLine,
  excerpt: "",
  note,
});

function claimsIn(): Claim[] {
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
        title: "An order remembers its refund",
        statement: "The moment of the refund is saved with the order.",
        verdictNote: "The order has the field, and a refund fills it in.",
      },
      [
        cite("src/orders.ts", 5, 5, "The new field."),
        cite("src/refunds/refund.ts", 8, 8, "Saved once the bank has paid."),
      ],
      0,
    ),
    {
      ...claim(
        falseClaimId,
        {
          title: "Nobody is refunded twice",
          statement: "However many times Refund is pressed, the bank pays the order back once.",
          verdictNote: "",
        },
        [
          cite(
            "src/refunds/refund.ts",
            6,
            8,
            "It looks at the order first, and saves the refund after the bank has paid.",
          ),
          cite(
            "test/refund.test.ts",
            6,
            7,
            "The test waits for the first refund to end before it starts the second.",
          ),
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
        title: "A second press says why nothing happened",
        statement: "Somebody who presses Refund again reads that the order was already refunded.",
        verdictNote: "The button shows the message when the refund answers false.",
      },
      [cite("src/refunds/refund-button.ts", 5, 5, "The person reads this instead of an error.")],
      2,
    ),
  ];
}

const changedIn = <Kept extends { readonly id: string }>(
  items: readonly Kept[],
  id: string,
  change: (item: Kept) => Partial<Kept>,
) => items.map((item) => (item.id === id ? { ...item, ...change(item) } : item));

export function createSampleClient(address: string): PorcelainClient {
  const topic: Topic = {
    id: sampleTopicId,
    projectId: teahouse.id,
    slug: "refund-once",
    title: "Refund an order only once",
    summary: "",
    story: {
      why: "A second press on Refund paid the same order back twice.",
      now: "The order remembers its refund, and a second press says why nothing happened.",
    },
    asked: "",
    after: null,
    draft: false,
    branch: "refund-once",
    baseRef: "main",
    worktreePath: null,
    checkedOutBranch: null,
    prNumber: null,
    prUrl: null,
    prTitle: null,
    prState: null,
    labels: [],
    status: "open",
    agentTarget: { kind: "copy" },
    version: 1,
    headSha,
    createdAt: at,
    archivedAt: null,
    broughtBack: false,
    updatedAt: at,
  };
  let claims = claimsIn();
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
        ? {
            status: "doubt" as const,
            verdictNote:
              "Two presses at the same moment both read the order before either one saves the refund, so the bank pays twice. The test never tries it.",
          }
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
        title: "An order remembers its refund",
        summary: "The moment of the refund is saved with the order.",
        core: ["src/refunds/refund.ts", "src/orders.ts"],
        repeats: ["test/refund.test.ts"],
        sections: [],
        evidence: [],
      },
      {
        title: "A second press says why nothing happened",
        summary: "Somebody who presses Refund again reads that the order was already refunded.",
        core: ["src/refunds/refund-button.ts"],
        repeats: [],
        sections: [],
        evidence: [],
      },
    ],
    other: [],
    madeBy: null,
    story: null,
    surprises: null,
    current: true,
  };

  return {
    ...createPorcelainClient({ address }),
    projects: async () => ({ projects: [teahouse] }),
    topic: async () => ({
      topic,
      project: teahouse,
      explainers: [],
      claims,
      evidence: [],
      comments,
      merged: false,
    }),
    media: async () => "",
    machine: async () => ({
      id: "sample",
      name: "your computer",
      protocolVersion,
      tools: {
        claude: { version: "2.1.0", signedIn: true },
        codex: { version: null, signedIn: false },
      },
    }),
    commitDetail: async () => change,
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
            decision ? [`- ${title}\n  ${decision.choice}. ${decision.note}`] : [],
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
          : files.map(({ file }) => ({
              ...file,
              reviewed: reviewed.has(file.path),
              returned: false,
            })),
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
    fileDiff: async (_topicId, { path }) => {
      const found = files.find(({ file }) => file.path === path)!;
      return { ...found, tooLarge: false, since: null };
    },
    tree: async () => ({ headSha, paths: files.map(({ file }) => file.path) }),
    canPull: async () => ({ waiting: false }),
    changeSamples: async () => ({ look: null, reading: false }),
    samples: async () => ({
      headSha,
      folders: ["src/refunds"],
      sizes: { "src/refunds": 2 },
      looks: [samples],
      reading: [],
    }),
    sampledFile: async (_projectId, _area, path) => ({ path, content: contentOf(path) }),
    file: async (_topicId, path) => ({ path, content: contentOf(path) }),
  };
}
