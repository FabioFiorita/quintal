import { appendFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout } from "node:timers/promises";
import {
  changesSchema,
  projectSchema,
  topicSchema,
  type ChangeProject,
} from "@porcelain/contracts";
import { answersFile, chosenCases } from "../../../tooling/verify/ai-cases.ts";
import { changes, score, type Alert, type MadeUpChange } from "./real-ai-changes.ts";
import { askInstalledChecker } from "./src/checker.ts";
import { outputOf } from "./src/run.ts";
import { claudeChecks, repositoryIn, testDaemon } from "./src/testing.ts";

const theirClaude: ChangeProject = { checker: claudeChecks, claudeFolder: "~/.claude" };

async function alertsFor({ id, title, asked, why, now, claims, before, after }: MadeUpChange) {
  const folder = await mkdtemp(join(tmpdir(), "porcelain-real-ai-"));
  try {
    const { root, git, commit } = repositoryIn(join(folder, "harbour"));
    commit("Rent boats by the day", before);
    git("switch", "--quiet", "--create", id);
    commit(title, after);

    const { call } = testDaemon({ askChecker: askInstalledChecker });
    const send = async (method: string, path: string, body?: unknown): Promise<unknown> => {
      const response = await call(method, path, body);
      if (!response.ok) throw new Error(`${method} ${path}: ${await response.text()}`);
      return response.json();
    };
    const project = projectSchema.parse(await send("POST", "/projects", { repoPath: root }));
    await send("PUT", `/projects/${project.id}`, theirClaude);
    const review = { projectId: project.id, slug: id, title, asked, story: { why, now } };
    const topic = topicSchema.parse(await send("POST", "/topics", { ...review, baseRef: "main" }));
    const at = `/topics/${topic.id}`;
    if (claims) await send("POST", `${at}/claims`, { claims });
    const groups = [{ title, core: Object.keys(after) }];
    await send("PUT", `${at}/changes/groups`, { groups });

    for (;;) {
      const { related } = changesSchema.parse(await send("GET", `${at}/changes`));
      if (related && !related.reading) {
        if (related.surprises) return related.surprises;
        throw new Error("Claude Code gave no answer.");
      }
      await setTimeout(1000);
    }
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}

const shown = ({ path, line, text, why }: Alert) => `${text} (${path}:${line})\n           ${why}`;

export async function realAi(chosen: readonly string[]) {
  const cases = chosenCases(changes, chosen);
  const version = await outputOf("claude", ["--version"], { cwd: homedir(), timeout: 10_000 });
  const answers = answersFile("porcelain");
  const began = performance.now();
  const looks = await Promise.all(
    cases.map(async (change) => {
      const { id, planted } = change;
      try {
        const alerts = await alertsFor(change);
        const { found, missed, falseAlerts } = score(planted, alerts);
        appendFileSync(
          answers,
          `${JSON.stringify({ id, missed: missed.map(({ mistake }) => mistake), falseAlerts, alerts })}\n`,
        );
        const lines = [
          ...found.map(({ mistake }) => `  found    ${mistake}`),
          ...missed.map(({ mistake }) => `  MISSED   ${mistake}`),
          ...falseAlerts.map((alert) => `  FALSE    ${shown(alert)}`),
        ];
        return {
          found: found.length,
          falseAlerts: falseAlerts.length,
          answered: true,
          text: [id, ...(lines.length > 0 ? lines : ["  right    No alerts"])].join("\n"),
        };
      } catch (error) {
        const text = `${id}\n  no answer: ${(error as Error).message}`;
        return { found: 0, falseAlerts: 0, answered: false, text };
      }
    }),
  );
  const planted = cases.reduce((total, one) => total + one.planted.length, 0);
  const found = looks.reduce((total, look) => total + look.found, 0);
  const falseAlerts = looks.reduce((total, look) => total + look.falseAlerts, 0);
  const seconds = Math.round((performance.now() - began) / 1000);
  const report = [
    ...looks.map(({ text }) => text),
    `Found ${found} of ${planted} planted mistakes. False alerts: ${falseAlerts}. It took ${seconds} seconds with ${version}. Read them in ${answers}`,
  ].join("\n\n");
  if (looks.some(({ answered }) => !answered)) throw new Error(report);
  return report;
}
