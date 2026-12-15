import { expect, test } from "vitest";
import { compatibleArtifact } from "./development-apk.ts";

const artifact = {
  id: 1,
  name: "tastik-x86_64-native",
  expired: false,
  digest: "sha256:example",
  workflow_run: { id: 4, head_branch: "main" },
};
const run = {
  path: ".github/workflows/android.yml",
  event: "push",
  conclusion: "success",
  head_repository: { full_name: "FabioFiorita/quintal" },
};

test("a newer PR artifact cannot displace the compatible main build", () => {
  const pr = { ...artifact, id: 2, workflow_run: { id: 5, head_branch: "main" } };
  expect(
    compatibleArtifact(artifact.name, [pr, artifact], (id) =>
      id === 5 ? { ...run, event: "pull_request" } : run,
    ),
  ).toEqual(artifact);
});

test("no fallback to a different native build or untrusted run", () => {
  for (const candidate of [
    { ...artifact, expired: true },
    { ...artifact, name: "capshug-x86_64-native" },
    { ...artifact, name: "tastik-x86_64-old" },
    { ...artifact, workflow_run: { id: 4, head_branch: "topic" } },
  ])
    expect(compatibleArtifact(artifact.name, [candidate], () => run)).toBeUndefined();
  for (const other of [
    { ...run, path: "other.yml" },
    { ...run, conclusion: "failure" },
    { ...run, head_repository: { full_name: "fork/quintal" } },
  ])
    expect(compatibleArtifact(artifact.name, [artifact], () => other)).toBeUndefined();
});
