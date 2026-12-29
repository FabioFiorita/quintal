import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { run } from "../run.ts";
import { git } from "./git.ts";
import type { Workspace } from "./workspace.ts";

const unpackTimeout = 60_000;

export async function withFilesOf<Result>(
  { root, commit }: Workspace,
  work: (folder: string) => Promise<Result>,
) {
  if (commit === null) return work(root);
  const folder = await mkdtemp(join(tmpdir(), "porcelain-commit-"));
  try {
    const packed = join(folder, "files.tar");
    const files = join(folder, "files");
    await mkdir(files);
    await git(root, ["archive", "--format=tar", `--output=${packed}`, commit]);
    await run("tar", ["-xf", packed, "-C", files], { cwd: folder, timeout: unpackTimeout });
    return await work(files);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}
