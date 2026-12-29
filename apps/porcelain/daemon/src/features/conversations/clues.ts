import type { Commit } from "@porcelain/contracts";
import { git } from "../../git/git.ts";
import { commitLog } from "../../git/log.ts";
import { filesWith, linesWith } from "../../git/search.ts";
import type { Workspace } from "../../git/workspace.ts";

const shortestWord = 4;
const mostWords = 8;
const tooCommon = 0.15;
const filesOffered = 20;
const linesInOneFile = 4;
const filesWithHistory = 5;
const commitsRead = 60;
const commitsOfEach = 10;
const latestCommits = 5;
const longestPatch = 16_000;

function wordsIn(question: string) {
  const words = question.toLowerCase().match(/[\p{L}\p{N}_-]+/gu) ?? [];
  return [...new Set(words.filter(({ length }) => length >= shortestWord))].slice(0, mostWords);
}

async function likelyFiles(workspace: Workspace, paths: readonly string[], question: string) {
  const scores = new Map<string, number>();
  const telling: string[] = [];
  await Promise.all(
    wordsIn(question).map(async (word) => {
      const inside = await filesWith(workspace, word);
      if (inside.length > paths.length * tooCommon && paths.length > filesOffered) return;
      telling.push(word);
      const found = [...inside, ...paths.filter((path) => path.toLowerCase().includes(word))];
      const rarity = Math.log(1 + paths.length / Math.max(1, found.length));
      for (const path of found) scores.set(path, (scores.get(path) ?? 0) + rarity);
    }),
  );
  const files = [...scores]
    .sort(([, a], [, b]) => b - a)
    .slice(0, filesOffered)
    .map(([path]) => path);
  return { telling, files };
}

export interface Reading {
  readonly workspace: Workspace;
  readonly headSha: string;
  readonly baseSha: string | undefined;
}

async function commitsAbout(
  { workspace: { root }, headSha, baseSha }: Reading,
  { telling, files }: Awaited<ReturnType<typeof likelyFiles>>,
  path: string | undefined,
) {
  const none: Commit[] = [];
  const [onScreen, own, saying, nearby, latest] = await Promise.all([
    path ? commitLog(root, headSha, commitsOfEach, { paths: [path] }) : none,
    baseSha ? commitLog(root, `${baseSha}..${headSha}`, commitsOfEach) : none,
    telling.length > 0 ? commitLog(root, headSha, commitsRead, { words: telling }) : none,
    files.length > 0
      ? commitLog(root, headSha, commitsOfEach, { paths: files.slice(0, filesWithHistory) })
      : none,
    commitLog(root, headSha, latestCommits),
  ]);
  const wordsSaid = ({ subject, body }: Commit) => {
    const text = `${subject} ${body}`.toLowerCase();
    return telling.filter((word) => text.includes(word)).length;
  };
  const best = saying.toSorted((a, b) => wordsSaid(b) - wordsSaid(a)).slice(0, commitsOfEach);
  const all = [...onScreen, ...own, ...best, ...nearby, ...latest];
  return [...new Map(all.map((commit) => [commit.sha, commit])).values()];
}

async function editsOf({ workspace: { root }, headSha }: Reading, path: string | undefined) {
  if (!path) return "";
  const options = [
    `--max-count=${commitsOfEach}`,
    "--format=commit %h %as",
    "--patch",
    "--no-ext-diff",
  ];
  const edits = await git(root, ["log", ...options, "--end-of-options", headSha, "--", path]);
  return edits.slice(0, longestPatch);
}

export async function cluesFor(
  reading: Reading,
  paths: readonly string[],
  { question, path }: { question: string; path: string | undefined },
) {
  const { workspace } = reading;
  const likely = await likelyFiles(workspace, paths, question);
  const [lines, commits, edits] = await Promise.all([
    linesWith(workspace, likely.telling, likely.files, linesInOneFile),
    commitsAbout(reading, likely, path),
    editsOf(reading, path),
  ]);
  return { lines, commits, edits };
}

export type Clues = Awaited<ReturnType<typeof cluesFor>>;
