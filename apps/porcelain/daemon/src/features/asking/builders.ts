import { open, readdir, stat } from "node:fs/promises";
import { join } from "node:path";
import type { Builder, ProjectAccounts, UnreviewedChange } from "@porcelain/contracts";
import { z } from "zod";
import { findEnvironment, folderIn } from "../../agent-accounts.ts";
import { isAbsent } from "../../git/paths.ts";
import { outputOf } from "../../run.ts";

export type ChangeToFind = Pick<UnreviewedChange, "branch" | "prUrl">;

export type FindBuilders = (
  folders: readonly string[],
  changes: readonly ChangeToFind[],
  project: ProjectAccounts,
) => Promise<(change: ChangeToFind) => Builder[]>;

const timeout = 30_000;

const threadsSchema = z.array(
  z.object({
    threadId: z.string(),
    title: z.string(),
    updatedAt: z.iso.datetime(),
    parentThreadId: z.string().nullable(),
    pullRequests: z.array(z.object({ url: z.string() })),
  }),
);

async function threadsInT3(folder: string) {
  const list = ["thread", "list", "--project", folder, "--json"];
  const listed = await outputOf("t3", list, { cwd: folder, timeout });
  const { data = [] } = threadsSchema.safeParse(JSON.parse(listed || "[]"));
  return data.filter(({ parentThreadId }) => parentThreadId === null);
}

const recent = 30 * 24 * 60 * 60 * 1000;
const beginning = 64 * 1024;

async function isOpenedByPerson(file: string) {
  const handle = await open(file);
  try {
    const { buffer, bytesRead } = await handle.read(Buffer.alloc(beginning), 0, beginning, 0);
    return buffer.toString("utf8", 0, bytesRead).includes('"entrypoint":"cli"');
  } finally {
    await handle.close();
  }
}

async function sessionsIn(claude: string, folder: string) {
  const at = join(claude, "projects", folder.replace(/[^a-z0-9]/gi, "-"));
  const names = await readdir(at).catch((error: unknown) => {
    if (isAbsent(error)) return [];
    throw error;
  });
  const sessions = [];
  for (const name of names.filter((one) => one.endsWith(".jsonl"))) {
    const file = join(at, name);
    const { mtimeMs } = await stat(file);
    if (Date.now() - mtimeMs > recent || !(await isOpenedByPerson(file))) continue;
    sessions.push({ file, id: name.replace(/\.jsonl$/, ""), updatedAt: new Date(mtimeMs) });
  }
  return sessions;
}

async function sessionsInClaude(
  folders: readonly string[],
  changes: readonly ChangeToFind[],
  { claudeAccount, codexAccount }: ProjectAccounts,
) {
  const found = new Map<string, Builder[]>();
  if (codexAccount && !claudeAccount) return found;
  const env = await findEnvironment("claude", claudeAccount);
  if (!env) return found;
  const claude = folderIn("claude", env);
  const sessions = (await Promise.all(folders.map((one) => sessionsIn(claude, one)))).flat();
  if (sessions.length === 0) return found;
  const files = sessions.map(({ file }) => file);
  for (const { branch, prUrl } of changes) {
    const wanted = [`"gitBranch":${JSON.stringify(branch)}`, ...(prUrl ? [`"${prUrl}"`] : [])];
    const patterns = wanted.flatMap((text) => ["-e", text]);
    const search = ["-lF", ...patterns, "--", ...files];
    const listed = (await outputOf("grep", search, { cwd: "/", timeout })) ?? "";
    const named = new Set(listed.split("\n"));
    found.set(
      branch,
      sessions
        .filter(({ file }) => named.has(file))
        .map(({ id, updatedAt }) => ({
          agent: { kind: "cli", runsIn: "claude", threadId: id },
          title: "",
          updatedAt: updatedAt.toISOString(),
        })),
    );
  }
  return found;
}

export const findInstalledBuilders: FindBuilders = async (folders, changes, project) => {
  const [threads, sessions] = await Promise.all([
    threadsInT3(folders[0]!),
    sessionsInClaude(folders, changes, project),
  ]);
  return ({ branch, prUrl }) =>
    [
      ...threads
        .filter(({ pullRequests }) => pullRequests.some(({ url }) => url === prUrl))
        .map(({ threadId, title, updatedAt }) => ({
          agent: { kind: "t3" as const, threadId },
          title,
          updatedAt,
        })),
      ...(sessions.get(branch) ?? []),
    ].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
};
