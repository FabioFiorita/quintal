import { commitOf, git } from "./git.ts";
import { mergeBase, resolveRef } from "./workspace.ts";

export interface Ends {
  baseSha: string;
  headSha: string;
}

async function branchesNamed(root: string, names: readonly string[]) {
  const refs = names.flatMap((name) => [name, `refs/remotes/origin/${name}`]);
  const commits = await Promise.all(refs.map((ref) => commitOf(root, ref)));
  return [...new Set(commits.filter((commit) => commit !== undefined))];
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

export async function endsBeforeMerge(
  root: string,
  headSha: string,
  {
    baseRef,
    defaultBranch,
    prNumber,
    lastBase,
  }: { baseRef: string; defaultBranch: string; prNumber: number | null; lastBase?: string },
): Promise<{ ends: Ends; landed: boolean }> {
  let landed = false;
  let before: string | undefined;
  for (const target of await branchesNamed(root, [baseRef, defaultBranch])) {
    const shared = await mergeBase(root, target, headSha);
    if (shared === headSha) before ??= await mergeThatBrought(root, headSha, target);
    else if (prNumber !== null) {
      landed ||= await wasSquashed(root, `${shared}..${target}`, prNumber);
    }
  }
  const base = await resolveRef(root, baseRef, lastBase);
  const shared = await mergeBase(root, base, headSha);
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
