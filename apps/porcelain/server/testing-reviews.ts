import { randomUUID } from "node:crypto";
import type { ComputerNews } from "@porcelain/contracts";
import { expect } from "vitest";
import type { Call, testPeople } from "./testing-people.ts";

export const at = "2026-12-30T12:00:00.000Z";
export const headSha = "a".repeat(40);

export function testReviews(link: ReturnType<typeof testPeople>["link"]) {
  return async function linkWithReview(person: Call, machineId: string = randomUUID()) {
    const linked = await link(person);
    const [projectId, topicId] = [randomUUID(), randomUUID()];
    const news = {
      projects: [{ projectId, changedAt: at }],
      topics: [{ topicId, version: 1, headSha }],
    };
    const tell = async (waiting: ComputerNews["waiting"] = []) =>
      expect(
        (await linked.computer("PUT", "/computer", { machineId, ...news, waiting })).status,
      ).toBe(204);
    await tell();
    return { ...linked, machineId, projectId, topicId, news, tell };
  };
}
