import { execFileSync } from "node:child_process";
import { join } from "node:path";
import {
  changesSchema,
  commitLogSchema,
  fileDiffSchema,
  fileSchema,
  topicDetailSchema,
  topicSchema,
  treeSchema,
} from "@porcelain/contracts";
import { expect, test, vi } from "vitest";
import { limitClaim, testDaemon, testRepository } from "../../testing.ts";
import { keepShown } from "../media/keep.ts";

const chapter = { title: "Lower the retry limit", core: ["src/retry.ts"], evidence: ["clip"] };

async function handedOver() {
  const { root, git, write } = testRepository();
  const at = (path: string) => join(root, "..", path);
  const worktree = at("worktree");
  const inWorktree = (...args: string[]) =>
    execFileSync("git", args, { cwd: worktree, encoding: "utf8", stdio: "pipe" }).trim();
  git("switch", "--quiet", "main");
  git("worktree", "add", "--quiet", worktree, "feature");
  write("../worktree/proof/clip.mp4", "a video");
  write("../worktree/proof/clip.png", "a poster");
  write("../worktree/proof/page/index.html", "<h1>Retries</h1>");
  write("../worktree/proof/page/css/style.css", "h1 { color: red }");
  inWorktree("add", "--all");
  inWorktree("commit", "--quiet", "--message=Record the proof");

  const daemon = testDaemon();
  const { projectId } = await daemon.review(root);
  const place = { projectId, slug: "merged", worktreePath: worktree, baseRef: "main" };
  const handOver = async (more: object = {}) => {
    const body = { ...place, title: "Fewer retries", prNumber: 12, ...more };
    return topicSchema.parse(await (await daemon.call("POST", "/topics", body)).json());
  };
  const { id } = await handOver();
  const change = async (method: string, path: string, body: unknown) => {
    const { status } = await daemon.call(method, `/topics/${id}${path}`, body);
    expect(status, path).toBeLessThan(300);
  };
  const read = async (path: string) => (await daemon.call("GET", `/topics/${id}${path}`)).json();
  const media = { path: at("worktree/proof/clip.mp4"), posterPath: at("worktree/proof/clip.png") };
  await change("POST", "/claims", { claims: [limitClaim] });
  await change("POST", "/evidence", {
    evidence: [{ id: "clip", kind: "video", title: "Clip", after: media }],
  });
  await change("PUT", "/explainer/explainer", { htmlPath: at("worktree/proof/page/index.html") });
  await change("PUT", "/changes/groups", { groups: [chapter] });
  const { headSha, files } = changesSchema.parse(await read("/changes"));
  await change("PUT", "/claims/limit/decision", { choice: "approve", note: "Good", headSha });
  const marks = files.map(({ path, fingerprint }) => ({ path, fingerprint }));
  await change("PUT", "/changes/reviewed", { scope: "topic", reviewed: true, files: marks });

  const text = async (path: string) => (await daemon.call("GET", `/topics/${id}${path}`)).text();
  const everything = async () => {
    const { claims, evidence, explainers } = topicDetailSchema.parse(await read(""));
    return {
      changes: changesSchema.parse(await read("/changes")),
      diff: fileDiffSchema.parse(await read("/changes/file?path=src/retry.ts")),
      file: fileSchema.parse(await read("/file?path=src/retry.ts")),
      tree: treeSchema.parse(await read("/tree")),
      log: commitLogSchema.parse(await read("/log")),
      shown: { claims, evidence, explainers },
      video: await text("/evidence/clip/media/after"),
      poster: await text("/evidence/clip/media/after/poster"),
      page: await text("/explainer/explainer/index.html"),
      style: await text("/explainer/explainer/css/style.css"),
    };
  };
  const cleanUp = () => {
    git("worktree", "remove", "--force", worktree);
    git("branch", "--quiet", "--delete", "--force", "feature");
    git("reflog", "expire", "--expire=now", "--all");
    git("gc", "--quiet", "--prune=now");
  };
  const squash = () => {
    git("merge", "--quiet", "--squash", "feature");
    git("commit", "--quiet", "--message=feat: fewer retries (#12)");
  };
  const merge = () => git("merge", "--quiet", "--no-ff", "--message=Merge #12", "feature");
  return {
    ...daemon,
    id,
    git,
    inWorktree,
    write,
    at,
    handOver,
    everything,
    cleanUp,
    squash,
    merge,
  };
}

test.for(["merge", "squash"] as const)(
  "a review merged with a %s opens complete once its branch, folder and media are gone",
  async (way) => {
    const review = await handedOver();
    const before = await review.everything();
    expect(before.changes.files.length).toBeGreaterThan(1);
    expect(before.changes.files.every(({ reviewed }) => reviewed)).toBe(true);
    expect(before.changes.related).toMatchObject({ current: true, groups: [chapter] });
    expect(before.shown.claims).toMatchObject([{ decision: { note: "Good", outdated: false } }]);
    expect([before.video, before.page]).toEqual([
      "a video",
      expect.stringContaining("<h1>Retries</h1>"),
    ]);
    review[way]();
    review.cleanUp();
    expect(await review.everything()).toEqual(before);
  },
);

test.for(["merge", "squash"] as const)(
  "a review merged with a %s stays as it was when its branch moves on",
  async (way) => {
    const review = await handedOver();
    const before = await review.everything();
    review[way]();
    review.inWorktree("reset", "--quiet", "--hard", "main");
    expect(await review.everything()).toEqual(before);
    review.write("../worktree/src/next.ts", "export {};\n");
    review.inWorktree("add", "--all");
    review.inWorktree("commit", "--quiet", "--message=Start something else");
    expect(await review.everything()).toEqual(before);

    const next = await review.handOver({ prNumber: 13 });
    expect(next).toMatchObject({ id: review.id, worktreePath: review.at("worktree") });
    const changes = await review.call("GET", `/topics/${review.id}/changes`);
    const { files } = changesSchema.parse(await changes.json());
    expect(files.map(({ path }) => path)).toEqual(["src/next.ts"]);
  },
);

test("a review merged before Porcelain kept anything gets its code and media back", async () => {
  const review = await handedOver();
  const before = await review.everything();
  const { store, context, id } = review;
  review.merge();
  store.ranges.remove(id, "range");
  const clip = store.evidence.find(id, "clip")!;
  const media = { path: review.at("worktree/proof/clip.mp4"), posterPath: review.at("gone.png") };
  store.evidence.save(id, "clip", clip.sortOrder, { ...clip, after: media });
  const page = store.explainers.find(id, "explainer")!;
  const assetDir = review.at("worktree/proof/page");
  store.explainers.save(id, "explainer", 0, { ...page, assetDir });
  const missing = vi.spyOn(console, "error").mockImplementation(() => {});

  await keepShown(context, id);
  expect(missing).toHaveBeenCalledOnce();
  const { changes } = await review.everything();
  review.cleanUp();
  const after = await review.everything();
  expect(changes).toEqual(before.changes);
  expect(after).toMatchObject({
    changes,
    video: before.video,
    page: before.page,
    style: before.style,
  });
});

test("a stacked review keeps its own files when the branch under it is merged and deleted", async () => {
  const review = await handedOver();
  review.inWorktree("switch", "--quiet", "--create", "upper");
  review.write("../worktree/src/upper.ts", "export {};\n");
  review.inWorktree("add", "--all");
  review.inWorktree("commit", "--quiet", "--message=Build on it");
  const upper = await review.handOver({ slug: "upper", baseRef: "feature", prNumber: 14 });
  const files = async () => {
    const answered = await review.call("GET", `/topics/${upper.id}/changes`);
    return changesSchema.parse(await answered.json()).files.map(({ path }) => path);
  };
  expect(await files()).toEqual(["src/upper.ts"]);
  review.merge();
  review.git("branch", "--quiet", "--delete", "--force", "feature");
  expect(await files()).toEqual(["src/upper.ts"]);
  review.git("merge", "--quiet", "--no-ff", "--message=Merge #14", "upper");
  review.git("worktree", "remove", "--force", review.at("worktree"));
  expect(await files()).toEqual(["src/upper.ts"]);
});
