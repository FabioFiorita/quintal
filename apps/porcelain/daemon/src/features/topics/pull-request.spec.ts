import { topicSchema, type PullRequestState } from "@porcelain/contracts";
import { expect, test } from "vitest";
import { testDaemon, testRepository } from "../../testing.ts";
import { refreshPullRequest, stateIn } from "./pull-request.ts";

const answered = (state: string, checks?: string) => ({
  data: {
    resource: {
      state,
      commits: { nodes: [{ commit: { statusCheckRollup: checks ? { state: checks } : null } }] },
    },
  },
});

test("reads what GitHub answers about a pull request", () => {
  expect(stateIn(answered("OPEN"))).toBe("open");
  expect(stateIn(answered("OPEN", "PENDING"))).toBe("open");
  expect(stateIn(answered("OPEN", "FAILURE"))).toBe("failing");
  expect(stateIn(answered("MERGED", "FAILURE"))).toBe("merged");
  expect(stateIn(answered("CLOSED"))).toBe("closed");
  expect(stateIn({ data: { resource: null } })).toBeUndefined();
});

test("a review keeps the last answer about its pull request, until it has another one", async () => {
  let says: PullRequestState | undefined = "failing";
  const daemon = testDaemon({ askPullRequest: async () => says });
  const { id, projectId } = await daemon.review(testRepository().root);
  const save = async (prUrl: string) => {
    const sent = { projectId, slug: "retries", prUrl };
    await daemon.call("POST", "/topics", sent);
  };
  const state = async () => {
    await refreshPullRequest(daemon.context, id);
    const { topic } = await (await daemon.call("GET", `/topics/${id}`)).json();
    return topicSchema.parse(topic).prState;
  };
  expect(await state()).toBeNull();
  await save("https://example.com/pull/1");
  expect(await state()).toBe("failing");
  says = undefined;
  expect(await state()).toBe("failing");
  await save("https://example.com/pull/2");
  expect(await state()).toBeNull();
});
