import { randomUUID } from "node:crypto";
import { listedSchema, topicSchema, type KeepTopic } from "@porcelain/contracts";
import { expect } from "vitest";
import type { Call, testPeople } from "./testing-people.ts";

export const at = "2026-12-30T12:00:00.000Z";
export const headSha = "a".repeat(40);

export function testReviews(link: ReturnType<typeof testPeople>["link"]) {
  async function linkMachine(person: Call, machineId: string = randomUUID()) {
    const linked = await link(person);
    expect((await linked.computer("PUT", "/computer", { machineId })).status).toBe(204);
    return { ...linked, machineId };
  }

  async function keepReview({ computer, machineId }: Awaited<ReturnType<typeof linkMachine>>) {
    const project = {
      id: randomUUID(),
      name: "bakery",
      repoPath: "/home/ana/bakery",
      defaultBranch: "main",
      machineId,
      createdAt: at,
      updatedAt: at,
    };
    const topic = topicSchema.parse({
      id: randomUUID(),
      projectId: project.id,
      slug: "oven",
      title: "Heat the oven sooner",
      branch: "oven",
      baseRef: "main",
      worktreePath: null,
      prNumber: null,
      prUrl: null,
      prTitle: null,
      status: "open",
      agentTarget: { kind: "copy" },
      version: 1,
      headSha,
      createdAt: at,
      updatedAt: at,
    });
    const claims = { unchecked: 1, proven: 0, doubt: 0, stale: 0 };
    const review: KeepTopic = {
      topic,
      listed: listedSchema.parse({ status: "approved", claims }),
      saved: [],
      removed: [],
    };
    expect((await computer("PUT", "/computer/projects", project)).status).toBe(204);
    expect((await computer("PUT", "/computer/topics", review)).status).toBe(204);
    return { project, topic, review };
  }

  return { linkMachine, keepReview };
}
