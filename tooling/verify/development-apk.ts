import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { constants, copyFile, mkdtemp, open, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { nativeFingerprint } from "./android.ts";

const repository = "FabioFiorita/quintal";
const workflow = ".github/workflows/android.yml";

interface Artifact {
  id: number;
  name: string;
  expired: boolean;
  digest: string;
  workflow_run: { id: number; head_branch: string };
}

interface Run {
  event: string;
  path: string;
  conclusion: string;
  head_repository: { full_name: string } | null;
}

// A pull request can upload an artifact with the same name, even from a branch called main.
export function compatibleArtifact(
  name: string,
  artifacts: Artifact[],
  runFor: (id: number) => Run,
) {
  for (const artifact of artifacts) {
    if (artifact.name !== name || artifact.expired || artifact.workflow_run.head_branch !== "main")
      continue;
    const run = runFor(artifact.workflow_run.id);
    if (
      run.path === workflow &&
      run.head_repository?.full_name === repository &&
      (run.event === "push" || run.event === "workflow_dispatch") &&
      run.conclusion === "success"
    )
      return artifact;
  }
}

function endpoint(path: string) {
  return `repos/${repository}/actions/${path}`;
}

function github<T>(path: string): T {
  return JSON.parse(execFileSync("gh", ["api", endpoint(path)], { encoding: "utf8" })) as T;
}

function lookup(name: string) {
  const { artifacts } = github<{ artifacts: Artifact[] }>(
    `artifacts?name=${encodeURIComponent(name)}&per_page=100`,
  );
  return compatibleArtifact(name, artifacts, (id) => github<Run>(`runs/${id}`));
}

async function sha256(file: string) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest("hex");
}

async function extractApk(zip: string, digest: string, destination: string) {
  if (`sha256:${await sha256(zip)}` !== digest)
    throw new Error("GitHub artifact checksum mismatch.");
  const dir = dirname(zip);
  execFileSync("unzip", ["-q", zip, "app-debug.apk", "-d", dir]);
  const apk = join(dir, "app-debug.apk");
  await copyFile(apk, destination, constants.COPYFILE_EXCL);
  return sha256(apk);
}

export async function download(artifact: Pick<Artifact, "id" | "digest">, destination: string) {
  const dir = await mkdtemp(join(tmpdir(), "android-build-"));
  try {
    const zip = join(dir, "artifact.zip");
    const file = await open(zip, "wx");
    try {
      execFileSync("gh", ["api", endpoint(`artifacts/${artifact.id}/zip`)], {
        stdio: ["ignore", file.fd, "inherit"],
      });
    } finally {
      await file.close();
    }
    return await extractApk(zip, artifact.digest, destination);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

if (import.meta.main) {
  const [command, app, destination] = process.argv.slice(2);
  if ((app !== "tastik" && app !== "capshug") || (command !== "plan" && command !== "download")) {
    throw new Error(
      "Usage: node tooling/verify/development-apk.ts plan|download tastik|capshug [output.apk]",
    );
  }
  const mobile = join(import.meta.dirname, "../../apps", app, "mobile");
  const name = `${app}-x86_64-${nativeFingerprint(mobile)}`;
  const artifact = lookup(name);
  if (command === "plan") {
    console.log(`name=${name}\nbuild=${!artifact}`);
  } else {
    if (!destination) throw new Error("Choose a new file for the development APK.");
    if (!artifact) throw new Error(`No compatible ${name} artifact. Check Android builds on main.`);
    console.log(await download(artifact, destination));
  }
}
