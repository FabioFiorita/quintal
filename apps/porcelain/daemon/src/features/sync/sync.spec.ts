import type { SyncedTopic } from "@porcelain/contracts";
import { syncedTopicSchema } from "@porcelain/contracts";
import { expect, test } from "vitest";
import { limitClaim, testDaemon, testRepository } from "../../testing.ts";
import { createCloud } from "./cloud.ts";

function recordedCloud(status = 200) {
  const requests: { method: string; path: string; body: unknown }[] = [];
  const cloud = createCloud(
    { url: "https://cloud.test", token: "cloud-token" },
    async (to, init) => {
      const body = typeof init?.body === "string" ? (JSON.parse(init.body) as unknown) : null;
      requests.push({ method: init?.method ?? "", path: new Request(to).url, body });
      return new Response(null, { status });
    },
  );
  return { cloud, requests };
}

test("a local-only project never reaches the cloud, even when sync is called directly", async () => {
  const { cloud, requests } = recordedCloud();
  const { call, review } = testDaemon({ cloud });
  const { id } = await review(testRepository().root);
  await call("POST", `/topics/${id}/claims`, { claims: [limitClaim] });
  const refused = await call("POST", `/topics/${id}/sync`);
  expect(refused.status).toBe(403);
  expect(await refused.json()).toEqual({ error: "local_only_project" });
  expect(requests).toEqual([]);
});

test("a synced topic leaves without this machine's paths, agent or media", async () => {
  const { cloud, requests } = recordedCloud();
  const { call, review } = testDaemon({ cloud });
  const { root, write } = testRepository();
  const { id } = await review(root, "synced");
  write("shots/after.png", "picture");
  await call("POST", `/topics/${id}/evidence`, {
    evidence: [
      { id: "shot", kind: "picture", title: "Screen", after: { path: `${root}/shots/after.png` } },
      {
        id: "speed",
        kind: "metric",
        title: "Time",
        metric: { before: "9", after: "3", delta: "-6" },
      },
    ],
  });
  expect((await call("POST", `/topics/${id}/sync`)).status).toBe(200);
  const [sent] = requests;
  expect(sent).toMatchObject({ method: "POST", path: "https://cloud.test/api/synced-topics" });
  const snapshot: SyncedTopic = syncedTopicSchema.parse(sent?.body);
  expect(snapshot.metrics.map((metric) => metric.id)).toEqual(["speed"]);
  expect(JSON.stringify(sent?.body)).not.toContain(root);
});

test("going back to local only stops syncing first, then deletes the cloud's copy", async () => {
  const { cloud, requests } = recordedCloud(500);
  const { call, review, store } = testDaemon({ cloud });
  const { id, projectId } = await review(testRepository().root, "synced");
  const changed = await call("PATCH", `/projects/${projectId}`, { syncMode: "local_only" });
  expect(changed.status).toBe(503);
  expect(store.project(projectId).syncMode).toBe("local_only");
  expect(requests).toMatchObject([
    { method: "DELETE", path: `https://cloud.test/api/synced-projects/${projectId}` },
  ]);
  expect((await call("POST", `/topics/${id}/sync`)).status).toBe(403);
  expect(requests).toHaveLength(1);
});
