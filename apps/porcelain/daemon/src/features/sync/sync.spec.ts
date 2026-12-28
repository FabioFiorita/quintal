import type { SyncedTopic } from "@porcelain/contracts";
import { syncedTopicSchema } from "@porcelain/contracts";
import { expect, test } from "vitest";
import { limitClaim, testDaemon, testRepository } from "../../testing.ts";
import { createCloud } from "./cloud.ts";

const retryGroups = { groups: [{ title: "Try less often", core: ["src/retry.ts"] }] };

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
  await call("PUT", `/topics/${id}/changes/groups`, retryGroups);
  const refused = await call("POST", `/topics/${id}/sync`);
  expect(refused.status).toBe(403);
  expect(await refused.json()).toEqual({ error: "local_only_project" });
  expect(requests).toEqual([]);
});

test("a synced topic leaves without this machine's paths, agent, media or groups", async () => {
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
  await call("PUT", `/topics/${id}/changes/groups`, retryGroups);
  expect((await call("POST", `/topics/${id}/sync`)).status).toBe(200);
  const [sent] = requests;
  expect(sent).toMatchObject({ method: "POST", path: "https://cloud.test/api/synced-topics" });
  const snapshot: SyncedTopic = syncedTopicSchema.parse(sent?.body);
  expect(snapshot.metrics.map((metric) => metric.id)).toEqual(["speed"]);
  expect(JSON.stringify(sent?.body)).not.toContain(root);
  expect(JSON.stringify(sent?.body)).not.toContain(retryGroups.groups[0]?.title);
});

function gate() {
  const reached = Promise.withResolvers<void>();
  const opened = Promise.withResolvers<void>();
  const pass = async () => {
    reached.resolve();
    await opened.promise;
  };
  return { reached: reached.promise, open: opened.resolve, pass };
}

test("going local waits for a copy on its way, and refuses one that arrives meanwhile", async () => {
  const { cloud, requests } = recordedCloud();
  const [upload, deletion] = [gate(), gate()];
  const { call, review, store } = testDaemon({
    cloud: {
      putTopic: async (topic) => {
        await upload.pass();
        await cloud.putTopic(topic);
      },
      deleteProject: async (id) => {
        await deletion.pass();
        await cloud.deleteProject(id);
      },
    },
  });
  const { id, projectId } = await review(testRepository().root, "synced");
  const copy = call("POST", `/topics/${id}/sync`);
  await upload.reached;
  const withdrawal = call("PATCH", `/projects/${projectId}`, { syncMode: "local_only" });
  upload.open();
  expect((await copy).status).toBe(200);
  await deletion.reached;
  const lateCopy = call("POST", `/topics/${id}/sync`);
  deletion.open();
  expect((await withdrawal).status).toBe(200);
  expect((await lateCopy).status).toBe(403);
  expect(requests.map(({ method }) => method)).toEqual(["POST", "DELETE"]);
  expect(store.project(projectId)).toMatchObject({ syncMode: "local_only", cloudCopy: false });
});

test("a project stays synced until the cloud confirms that its copies are gone", async () => {
  const { cloud, requests } = recordedCloud();
  const { call, review, store, context } = testDaemon({ cloud });
  const { id, projectId } = await review(testRepository().root, "synced");
  await call("POST", `/topics/${id}/sync`);
  const goLocal = () => call("PATCH", `/projects/${projectId}`, { syncMode: "local_only" });
  for (const broken of [recordedCloud(500).cloud, null]) {
    context.cloud = broken;
    expect(await (await goLocal()).json()).toMatchObject({ error: "cloud_unavailable" });
  }
  expect(store.project(projectId)).toMatchObject({ syncMode: "synced", cloudCopy: true });
  context.cloud = cloud;
  expect((await goLocal()).status).toBe(200);
  expect(store.project(projectId).syncMode).toBe("local_only");
  expect(requests.map(({ method }) => method)).toEqual(["POST", "DELETE"]);
});

test("a project that was never copied goes local without asking the cloud", async () => {
  const { call, review } = testDaemon();
  const { projectId } = await review(testRepository().root, "synced");
  const changed = await call("PATCH", `/projects/${projectId}`, { syncMode: "local_only" });
  expect(await changed.json()).toMatchObject({ syncMode: "local_only" });
});
