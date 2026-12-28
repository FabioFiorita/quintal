import { claimChecksSchema, historyAnswerSchema, topicDetailSchema } from "@porcelain/contracts";
import { expect, test } from "vitest";
import { limitClaim, testDaemon, testRepository } from "../../testing.ts";
import type { AskChecker } from "./checker.ts";

const answering =
  (value: unknown): AskChecker =>
  async ({ schema }) => ({ checkedBy: "claude", value: schema.parse(value), problem: null });

const proven = {
  verdict: "proven",
  why: "The constant is 3.",
  citations: [{ ...limitClaim.citations[0], note: "The new limit" }],
};

async function claimed(askChecker?: AskChecker) {
  const repository = testRepository();
  const daemon = testDaemon(askChecker ? { askChecker } : {});
  const { id } = await daemon.review(repository.root);
  await daemon.call("POST", `/topics/${id}/claims`, { claims: [limitClaim] });
  const verify = async (path: string, body?: unknown) =>
    claimChecksSchema.parse(await (await daemon.call("POST", `/topics/${id}${path}`, body)).json())
      .results;
  const claim = async () => {
    const detail = await (await daemon.call("GET", `/topics/${id}`)).json();
    return topicDetailSchema.parse(detail).claims[0];
  };
  return { ...repository, ...daemon, id, verify, claim };
}

test("a proven claim goes stale only when a commit touches a file it cites", async () => {
  const { verify, claim, commit, store, id } = await claimed(answering(proven));
  const [checked] = await verify("/claims/limit/verify");
  expect(checked).toMatchObject({ checkedBy: "claude", claim: { status: "proven" } });
  expect(checked?.claim.checkedHeadSha).toBe(store.topic(id).headSha);
  commit("Notes", { "docs/notes.md": "More\n" });
  expect((await claim())?.status).toBe("proven");
  const head = commit("Longer wait", { "src/retry.ts": "export const limit = 3;\nwait = 200;\n" });
  expect((await claim())?.status).toBe("stale");
  const rechecked = await verify("/claims/recheck", {});
  expect(rechecked).toMatchObject([{ claim: { status: "proven", checkedHeadSha: head } }]);
  expect(await verify("/claims/recheck", {})).toEqual([]);
});

test("an agent proves nothing with lines that Git doesn't have", async () => {
  const citations = [{ ...proven.citations[0], excerpt: "export const limit = 4;" }];
  const { verify } = await claimed(answering({ ...proven, citations }));
  const [checked] = await verify("/claims/limit/verify");
  expect(checked?.claim.status).toBe("unchecked");
  expect(checked?.claim.verdictNote).toContain("no line that Git has");
});

test("without an agent, wrong citations raise a doubt and right ones prove nothing", async () => {
  const { verify, write } = await claimed();
  expect(await verify("/claims/limit/verify")).toMatchObject([
    { claim: { status: "unchecked" }, checkedBy: null, problem: "checker_unavailable" },
  ]);
  write("src/retry.ts", "export const limit = 9;\n");
  expect(await verify("/claims/limit/verify")).toMatchObject([{ claim: { status: "doubt" } }]);
});

test("a reworded claim loses its verdict and decision, and the same claim keeps them", async () => {
  const { verify, call, claim, store, id } = await claimed(answering(proven));
  await verify("/claims/limit/verify");
  const { headSha } = store.topic(id);
  await call("PUT", `/topics/${id}/claims/limit/decision`, { choice: "approve", headSha });
  await call("POST", `/topics/${id}/claims`, { claims: [limitClaim] });
  expect(await claim()).toMatchObject({
    status: "proven",
    citations: proven.citations,
    decision: { choice: "approve" },
  });
  await call("POST", `/topics/${id}/claims`, {
    claims: [{ ...limitClaim, statement: "The limit is 4." }],
  });
  expect(await claim()).toMatchObject({ status: "unchecked", checkedAt: null });
  expect(await claim()).not.toHaveProperty("decision");
});

test("a history answer keeps only the citations Git confirms", async () => {
  const repository = testRepository();
  const head = repository.git("rev-parse", "HEAD");
  const { call, review } = testDaemon({
    askChecker: answering({
      how: ["It stops at 3. [[f1]]"],
      why: ["Somebody lowered it. [[c1]]", "A customer asked. [[c2]]"],
      unknown: [],
      commits: [
        { mark: "c1", sha: head, note: "" },
        { mark: "c2", sha: "0".repeat(40), note: "" },
      ],
      files: [{ ...proven.citations[0], mark: "f1" }],
    }),
  });
  const { id } = await review(repository.root);
  const asked = { mode: "why", question: "Why is the retry limit 3?" };
  const answer = await call("POST", `/topics/${id}/history/ask`, asked);
  const { answer: found, citations } = historyAnswerSchema.parse(await answer.json());
  expect(found?.why).toEqual(["Somebody lowered it. [[c1]]", "A customer asked."]);
  expect(citations.map(({ mark }) => mark)).toEqual(["c1", "f1"]);
});

test("without an agent, a history question returns the commits that match it", async () => {
  const { call, id } = await claimed();
  const asked = { mode: "why", question: "Why is the retry limit 3?" };
  const answer = await call("POST", `/topics/${id}/history/ask`, asked);
  expect(await answer.json()).toMatchObject({
    answer: null,
    problem: "checker_unavailable",
    citations: [{ subject: "Lower the retry limit" }, { subject: "Add the retry limit" }],
  });
});
