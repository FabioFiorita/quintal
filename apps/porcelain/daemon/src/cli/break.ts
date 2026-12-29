import { once } from "node:events";
import { readFile } from "node:fs/promises";
import { createServer } from "node:net";
import { join } from "node:path";
import {
  pickedBreaksSchema,
  type Break,
  type SaveBreaks,
  type Topic,
  type TriedBreak,
} from "@porcelain/contracts";
import { z } from "zod";
import { SetupError } from "../config.ts";
import type { Broken, RunTests } from "./box.ts";
import type { DaemonClient } from "./client.ts";

const allTime = 110_000;
const slack = 5000;
const tooLong = "These tests take too long. Pass fewer of them.";

async function takeTurn({ url }: DaemonClient) {
  const turn = createServer().listen(`\0porcelain-break ${url}`);
  await once(turn, "listening").catch(() => {
    throw new SetupError("Another change is being tried right now. Run this again later.");
  });
  return turn;
}

async function brokenBy(root: string, { path, line, becomes }: Break): Promise<Broken> {
  const file = join(root, path);
  const lines = (await readFile(file, "utf8")).split("\n");
  lines.splice(line - 1, 1, ...(becomes === "" ? [] : [becomes]));
  return { file, content: lines.join("\n") };
}

async function tryEach(
  runTests: RunTests,
  root: string,
  breaks: readonly Break[],
  { usual, until }: { usual: number; until: number },
) {
  const enough = usual * 3 + slack;
  const reached = new Map<string, boolean>();
  const tried: TriedBreak[] = [];
  const unreached: Break[] = [];
  const passesWith = async (broken: Broken) => {
    const left = until - performance.now();
    if (left < usual) return undefined;
    const { passed, cut } = await runTests(Math.min(enough, left), [broken]);
    return cut && left < enough ? undefined : passed;
  };
  for (const one of breaks) {
    if (reached.get(one.path) !== false) {
      const passed = await passesWith(await brokenBy(root, one));
      if (passed === undefined) break;
      if (!passed) reached.set(one.path, true);
      if (passed && !reached.has(one.path)) {
        const ruined = { file: join(root, one.path), content: "}{ this file is broken\n" };
        const ignored = await passesWith(ruined);
        if (ignored === undefined) break;
        reached.set(one.path, !ignored);
      }
      if (reached.get(one.path)) tried.push({ ...one, noticed: !passed });
    }
    if (!reached.get(one.path)) unreached.push(one);
  }
  return { tried, unreached };
}

const shown = ({ text, path, line, becomes }: Break) => ({ text, path, line, becomes });

function nextStep(unreached: number, unnoticed: number) {
  if (unreached > 0) {
    return "These tests never open the files under notReached, so the review leaves those breaks out. Run this again with the tests that do. When there are none, say so in the chat.";
  }
  if (unnoticed > 0) return "Add a test for each one that matters, commit, and run this again.";
  return undefined;
}

async function tryBreaks(
  daemon: DaemonClient,
  { id, worktreePath }: Topic,
  command: string,
  runTests: RunTests,
) {
  const until = performance.now() + allTime;
  if (worktreePath === null) throw new SetupError("The change's folder is gone.");
  const [first, { headSha, breaks, problem }] = await Promise.all([
    runTests(allTime / 2),
    daemon.call(pickedBreaksSchema, "POST", `/topics/${id}/breaks/pick`, { command }),
  ]);
  if (first.cut) throw new SetupError(tooLong);
  if (!first.passed) {
    const why = "The tests fail before anything is broken. They run without the network.";
    throw new SetupError(`${why}\n\n${first.output.trim()}`);
  }
  if (problem) throw new SetupError("No agent chose the breaks. Run this again.");
  if (breaks.length === 0) return "Nothing in this change is worth breaking.";
  const time = { usual: first.took, until };
  const { tried, unreached } = await tryEach(runTests, worktreePath, breaks, time);
  if (tried.length === 0 && unreached.length === 0) throw new SetupError(tooLong);
  if (tried.length > 0) {
    const result: SaveBreaks = { headSha, breaks: tried };
    await daemon.call(z.undefined(), "PUT", `/topics/${id}/breaks`, result);
  }
  const unnoticed = tried.filter(({ noticed }) => !noticed).map(shown);
  return {
    unnoticed,
    noticed: tried.filter(({ noticed }) => noticed).map(shown),
    notReached: unreached.map(shown),
    next: nextStep(unreached.length, unnoticed.length),
  };
}

export async function breakChange(
  daemon: DaemonClient,
  topic: Topic,
  command: string,
  runTests: RunTests,
) {
  const turn = await takeTurn(daemon);
  try {
    return await tryBreaks(daemon, topic, command, runTests);
  } finally {
    turn.close();
  }
}
