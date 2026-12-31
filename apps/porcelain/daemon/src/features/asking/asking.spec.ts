import {
  deliverySchema,
  projectSchema,
  unreviewedSchema,
  type AgentTarget,
  type Builder,
} from "@porcelain/contracts";
import { expect, test } from "vitest";
import { testDaemon, testRepository } from "../../testing.ts";
import { askByItself } from "../../actions/ask.ts";
import type { PullRequest } from "./pull-requests.ts";

const builder: Builder = {
  agent: { kind: "t3", threadId: "thread-1" },
  title: "Lower the limit",
  updatedAt: "2026-01-05T11:00:00.000Z",
};

const pullRequest = (number: number, changes: Partial<PullRequest> = {}): PullRequest => ({
  number,
  title: "Lower the retry limit",
  url: `https://github.example/harbor/pull/${number}`,
  isDraft: false,
  headRefName: "feature",
  baseRefName: "main",
  createdAt: "2027-01-05T12:00:00.000Z",
  ...changes,
});

async function asking(
  open: PullRequest[],
  { builders = [builder], closed = [] }: { builders?: Builder[]; closed?: PullRequest[] } = {},
) {
  const repository = testRepository();
  const sent: { target: AgentTarget; text: string }[] = [];
  const daemon = testDaemon({
    listPullRequests: async (_root, state) => (state === "open" ? open : closed),
    findBuilders: async () => () => builders,
    deliver: async (target, text) => {
      sent.push({ target, text });
      return { status: target.kind === "copy" ? "copy_only" : "delivered" };
    },
  });
  const made = await daemon.call("POST", "/projects", { repoPath: repository.root });
  const { id } = projectSchema.parse(await made.json());
  const at = `/projects/${id}`;
  return {
    ...repository,
    ...daemon,
    sent,
    unreviewed: async () =>
      unreviewedSchema.parse(await (await daemon.call("GET", `${at}/unreviewed`)).json()),
    ask: (body: object) => daemon.call("POST", `${at}/ask`, body),
    switchOn: (asks: boolean) => daemon.call("PUT", at, { asks }),
  };
}

test("a pull request without a review is asked for once, in the thread that built it", async () => {
  const { unreviewed, ask, sent, store, call } = await asking([pullRequest(12)]);
  expect(await unreviewed()).toMatchObject({
    changes: [{ branch: "feature", prNumber: 12, builders: [{ title: "Lower the limit" }] }],
    askedGitHub: true,
  });
  const change = { branch: "feature", threadId: "thread-1" };
  const { topicId, ...delivery } = deliverySchema.parse(await (await ask(change)).json());
  expect(delivery).toMatchObject({ status: "delivered", asksAt: store.topic(topicId).headSha });
  expect(sent).toEqual([{ target: builder.agent, text: delivery.copyText }]);
  expect(delivery.copyText).toContain(`porcelain guide --topic ${topicId}`);
  expect(store.topic(topicId)).toMatchObject({
    slug: "pr-12",
    title: "Lower the retry limit",
    draft: true,
    prUrl: "https://github.example/harbor/pull/12",
    branch: "feature",
  });
  expect((await unreviewed()).changes).toEqual([]);
  expect((await ask(change)).status).toBe(404);

  await call("PUT", `/topics/${topicId}/changes/groups`, {
    groups: [{ title: "Limit", core: ["src/retry.ts"] }],
  });
  await call("POST", `/topics/${topicId}/ask`);
  expect(sent[1]?.text).toContain(`porcelain groups show --topic ${topicId}`);
});

test("a recent worktree counts without a pull request, and a finished or old one doesn't", async () => {
  const { git, root, commit, unreviewed, ask } = await asking([], {
    builders: [],
    closed: [pullRequest(9, { headRefName: "merged" })],
  });
  const now = { "docs/today.md": "Today\n" };
  for (const branch of ["merged", "recent"]) {
    git("switch", "--quiet", "--create", branch, "main");
    commit("Write today down", now);
    git("switch", "--quiet", "feature");
    git("worktree", "add", "--quiet", `${root}-${branch}`, branch);
  }
  git("worktree", "add", "--quiet", "-b", "empty", `${root}-empty`, "main");
  const { changes } = await unreviewed();
  expect(changes.map(({ branch }) => branch).toSorted()).toEqual(["feature", "recent"]);
  const answer = deliverySchema.parse(await (await ask({ branch: "recent" })).json());
  expect(answer).toMatchObject({ status: "copy_only", deliveredVia: "copy" });
});

test("Porcelain asks by itself only for ready pull requests opened after it was switched on", async () => {
  const open = [
    pullRequest(1, { headRefName: "before", createdAt: "2025-01-01T12:00:00.000Z" }),
    pullRequest(2, { isDraft: true }),
  ];
  const { context, sent, switchOn } = await asking(open);
  open.push(pullRequest(3));
  await askByItself(context);
  expect(sent).toEqual([]);
  await switchOn(true);
  open.pop();
  await askByItself(context);
  expect(sent).toEqual([]);
  open[1] = pullRequest(2);
  await askByItself(context);
  await askByItself(context);
  expect(sent.map(({ target }) => target.threadId)).toEqual(["thread-1"]);
});

test("Porcelain never asks by itself about a pull request that none of the person's threads built", async () => {
  const { context, sent, store, switchOn } = await asking([pullRequest(4)], { builders: [] });
  await switchOn(true);
  await askByItself(context);
  expect(sent).toEqual([]);
  expect(store.topics()).toEqual([]);
});
