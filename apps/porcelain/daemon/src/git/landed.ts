import { DaemonError } from "../errors.ts";
import { commitOf, commitsOf, git } from "./git.ts";
import { mergeBase } from "./workspace.ts";

export interface Ends {
  baseSha: string;
  headSha: string;
}

const linesIn = (output: string) => output.split("\n").filter(Boolean);

async function mergeThatBrought(root: string, headSha: string, target: string) {
  const range = `${headSha}..${target}`;
  const [own, after] = await Promise.all([
    git(root, ["rev-list", "--first-parent", range]),
    git(root, ["rev-list", "--ancestry-path", range]),
  ]);
  const holdsHead = new Set(linesIn(after));
  const merge = linesIn(own).findLast((commit) => holdsHead.has(commit));
  const before = merge && (await commitOf(root, `${merge}^1`));
  return before === headSha ? undefined : before;
}

async function wasSquashed(root: string, range: string, prNumber: number) {
  const mark = `(#${prNumber})`;
  const subjects = await git(root, [
    "log",
    "--first-parent",
    "--format=%s",
    "--fixed-strings",
    `--grep=${mark}`,
    range,
    "--",
  ]);
  return linesIn(subjects).some((subject) => subject.endsWith(mark));
}

export interface Targets {
  base: string | undefined;
  every: ReadonlySet<string>;
}

export async function targetsOf(
  root: string,
  { baseRef, defaultBranch }: { baseRef: string; defaultBranch: string },
): Promise<Targets> {
  const refs = [baseRef, defaultBranch].flatMap((name) => [name, `refs/remotes/origin/${name}`]);
  const commits = await commitsOf(root, refs);
  return {
    base: commits[0] ?? commits[1],
    every: new Set(commits.filter((commit) => commit !== undefined)),
  };
}

export async function endsBeforeMerge(
  root: string,
  headSha: string,
  { base, every }: Targets,
  prNumber: number | null,
): Promise<{ ends: Ends; landed: boolean }> {
  if (base === undefined) throw new DaemonError("missing_ref");
  const sharedWith = new Map(
    await Promise.all(
      [...new Set([base, ...every])].map(
        async (target) => [target, await mergeBase(root, target, headSha)] as const,
      ),
    ),
  );
  let landed = false;
  let before: string | undefined;
  for (const target of every) {
    const shared = sharedWith.get(target);
    if (shared === headSha) before ??= await mergeThatBrought(root, headSha, target);
    else if (prNumber !== null) {
      landed ||= await wasSquashed(root, `${shared}..${target}`, prNumber);
    }
  }
  const shared = sharedWith.get(base)!;
  const baseSha =
    shared === headSha && before !== undefined ? await mergeBase(root, before, headSha) : shared;
  return { ends: { baseSha, headSha }, landed: baseSha !== headSha && (landed || !!before) };
}

const refFor = (topicId: string) => `refs/porcelain-v2/${topicId}`;

export async function holdCommit(root: string, topicId: string, commit: string) {
  await git(root, ["update-ref", refFor(topicId), commit]);
}

export async function releaseCommit(root: string, topicId: string) {
  await git(root, ["update-ref", "-d", refFor(topicId)]);
}
