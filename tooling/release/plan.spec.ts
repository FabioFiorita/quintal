import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { expect, onTestFinished, test } from "vitest";
import { releaseTarget, requireMainByHand, type Trigger } from "./plan.ts";

const versions = { tastik: "5.0.1", capshug: "6.0.0", porcelain: "2.0.0" };
const target = (trigger: Partial<Trigger>) =>
  releaseTarget(
    {
      event: "workflow_dispatch",
      refType: "branch",
      refName: "main",
      product: "tastik",
      environment: "preview",
      macBuild: false,
      rehearseRollback: false,
      ...trigger,
    },
    (product) => versions[product],
  );

test("deploys tastik from main without a version bump", () => {
  for (const environment of ["preview", "production"])
    expect(target({ product: "tastik", environment })).toEqual({
      product: "tastik",
      environment,
      version: versions["tastik"],
    });
});

test("refuses automatic runs, other refs, invalid targets and production rollback drills", () => {
  expect(() => target({ event: "push", refType: "tag", refName: "tastik-v5.0.1" })).toThrow(
    "manually",
  );
  expect(() => target({ refName: "feat/x" })).toThrow("main");
  expect(() => target({ refType: "tag", refName: "tastik-v5.0.1" })).toThrow("main");
  expect(() => target({ product: "other" })).toThrow("Choose");
  expect(() => target({ environment: "" })).toThrow("Choose");
  expect(() => target({ environment: "production", rehearseRollback: true })).toThrow(
    "only in Preview",
  );
  expect(target({ rehearseRollback: true }).environment).toBe("preview");
});

test("builds Tastik on demand from main or on its exact Mac release tag", () => {
  const mac = { macBuild: true, environment: "production" };
  expect(target(mac).version).toBe("5.0.1");
  expect(() => target({ ...mac, event: "push" })).toThrow("manually");
  expect(target({ ...mac, refType: "tag", refName: "tastik-v5.0.1" }).version).toBe("5.0.1");
  expect(target({ ...mac, event: "push", refType: "tag", refName: "tastik-v5.0.1" }).version).toBe(
    "5.0.1",
  );
  expect(() => target({ ...mac, refType: "tag", refName: "tastik-v5.0.2" })).toThrow("must match");
  expect(() => target({ ...mac, refType: "tag", refName: "tastik-v5.0.1-beta.1" })).toThrow(
    "must match",
  );
  expect(() => target({ ...mac, product: "capshug" })).toThrow("Choose tastik or porcelain");
});

test("a pushed tag names its product, and a Mac app isn't a server to deploy", () => {
  const mac = { macBuild: true, environment: "production", product: "porcelain" };
  expect(target(mac)).toMatchObject({ product: "porcelain", version: "2.0.0" });
  const pushed = { ...mac, product: "", event: "push", refType: "tag" };
  expect(target({ ...pushed, refName: "porcelain-v2.0.0" })).toMatchObject({
    product: "porcelain",
    version: "2.0.0",
  });
  expect(() => target({ ...pushed, refName: "porcelain-v5.0.1" })).toThrow("must match");
  expect(() => target({ ...mac, macBuild: false })).toThrow("Choose tastik or capshug");
});

test("by hand, Preview takes only a clean commit of main that passed Check", () => {
  const folder = mkdtempSync(join(tmpdir(), "quintal-main-"));
  onTestFinished(() => rmSync(folder, { recursive: true, force: true }));
  const git = (...args: string[]) =>
    execFileSync("git", ["-c", "user.name=Ana", "-c", "user.email=ana@example.com", ...args], {
      cwd: folder,
    });
  const commit = () => git("commit", "--quiet", "--allow-empty", "--message=Change");
  const update = (shell = {}, passed = true) =>
    requireMainByHand(pathToFileURL(`${folder}/`), shell, () => passed);
  git("init", "--quiet");
  commit();
  git("update-ref", "refs/remotes/origin/main", "HEAD");
  expect(() => update()).not.toThrow();
  expect(() => update({}, false)).toThrow("hasn't passed");
  commit();
  expect(() => update()).toThrow("isn't on main");
  expect(() => update({ CI: "true" })).not.toThrow();
  git("reset", "--quiet", "--hard", "origin/main");
  writeFileSync(join(folder, "draft.ts"), "");
  expect(() => update()).toThrow("uncommitted changes");
});
