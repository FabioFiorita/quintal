import { topicSchema } from "@porcelain/contracts";
import { expect, test } from "vitest";
import { testDaemon, testRepository } from "../../testing.ts";

test("labels are the person's, keep one spelling, and stay when the agent sends the review again", async () => {
  const { root } = testRepository();
  const daemon = testDaemon();
  const first = await daemon.review(root);
  const save = async (slug: string) => {
    const sent = { projectId: first.projectId, slug, title: slug, baseRef: "main" };
    return topicSchema.parse(await (await daemon.call("POST", "/topics", sent)).json());
  };
  const other = await save("other");
  const label = async (id: string, labels: string[]) => {
    const response = await daemon.call("PUT", `/topics/${id}/labels`, { labels });
    return { status: response.status, body: await response.json() };
  };
  const labeled = topicSchema.parse((await label(first.id, ["Routine", " late "])).body);
  expect(labeled).toMatchObject({ labels: ["late", "Routine"], updatedAt: first.updatedAt });
  expect((await label(other.id, ["routine", "ROUTINE"])).body.labels).toEqual(["Routine"]);
  expect((await save("retries")).labels).toEqual(["late", "Routine"]);
  expect((await label(first.id, [" "])).status).toBe(400);
  expect((await label(first.id, [])).body.labels).toEqual([]);
});
