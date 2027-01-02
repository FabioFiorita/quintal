import type { PullRequestState, Topic } from "@porcelain/contracts";
import { z } from "zod";
import type { DaemonContext } from "../../context.ts";
import { joined, tracked } from "../../joined.ts";
import { run, RunError } from "../../run.ts";
import { createScheduler } from "../../scheduler.ts";

export type AskPullRequest = (root: string, url: string) => Promise<PullRequestState | undefined>;

const question = `query($url: URI!) {
  resource(url: $url) {
    ... on PullRequest {
      state
      commits(last: 1) { nodes { commit { statusCheckRollup { state } } } }
    }
  }
}`;

const answerSchema = z.object({
  data: z.object({
    resource: z.object({
      state: z.enum(["OPEN", "CLOSED", "MERGED"]),
      commits: z.object({
        nodes: z.array(
          z.object({
            commit: z.object({ statusCheckRollup: z.object({ state: z.string() }).nullable() }),
          }),
        ),
      }),
    }),
  }),
});

const fails = new Set(["FAILURE", "ERROR"]);

export function stateIn(answer: unknown): PullRequestState | undefined {
  const { data } = answerSchema.safeParse(answer);
  if (!data) return undefined;
  const { state, commits } = data.data.resource;
  if (state === "MERGED") return "merged";
  if (state === "CLOSED") return "closed";
  const checks = commits.nodes[0]?.commit.statusCheckRollup?.state;
  return checks !== undefined && fails.has(checks) ? "failing" : "open";
}

export const askGitHub: AskPullRequest = async (root, url) => {
  const asked = ["api", "graphql", "-f", `query=${question}`, "-f", `url=${url}`];
  try {
    const { stdout } = await run("gh", asked, { cwd: root, timeout: 15_000 });
    return stateIn(JSON.parse(stdout.toString("utf8")));
  } catch (error) {
    if (error instanceof RunError || error instanceof SyntaxError) return undefined;
    throw error;
  }
};

export const forgetOtherAnswer = <Given extends { prUrl?: string | null | undefined }>(
  given: Given,
  known: Pick<Topic, "prUrl"> | undefined,
) =>
  given.prUrl === undefined || given.prUrl === known?.prUrl ? given : { ...given, prState: null };

export async function refreshPullRequest(context: DaemonContext, topicId: string) {
  const { store, askPullRequest } = context;
  const { prUrl, projectId } = store.topic(topicId);
  if (!prUrl) return;
  const { repoPath } = store.project(projectId);
  const prState = await joined(store, `pull request ${prUrl}`, () =>
    askPullRequest(repoPath, prUrl),
  );
  const known = store.topic(topicId);
  if (!prState || known.prUrl !== prUrl || known.prState === prState) return;
  store.changeTopic(topicId, ({ updatedAt }) => ({ prState, updatedAt }));
}

export const refreshInBackground = (context: DaemonContext, topicId: string) =>
  void tracked(
    context.store,
    refreshPullRequest(context, topicId).catch((error: unknown) =>
      console.error("GitHub wasn't asked about the pull request", error),
    ),
  );

const between = 2 * 60 * 1000;

export function followPullRequests(context: DaemonContext) {
  const scheduler = createScheduler();
  async function refreshAll() {
    const listed = context.store
      .topics()
      .filter(({ archivedAt, prState }) => archivedAt === null && prState !== "merged");
    for (const { id } of listed) {
      await refreshPullRequest(context, id).catch((error: unknown) =>
        console.error(`GitHub wasn't asked about ${id}`, error),
      );
    }
    scheduler.later(between, refreshAll);
  }
  scheduler.later(0, refreshAll);
  return () => scheduler.stop();
}
