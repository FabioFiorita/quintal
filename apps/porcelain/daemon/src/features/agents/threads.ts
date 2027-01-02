import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import type { Checker, Project, StartThread, ThreadStarter } from "@porcelain/contracts";
import { z } from "zod";
import { folderIn, wholePath } from "../../agent-folders.ts";
import { isAbsent } from "../../git/paths.ts";
import { run, RunError } from "../../run.ts";
import { threadsListed, timeout } from "../../t3.ts";

export interface Threads {
  starter: (project: Project) => Promise<ThreadStarter>;
  start: (project: Project, thread: StartThread) => Promise<boolean>;
}

const drivers: Record<Checker, string> = { claude: "claudeAgent", codex: "codex" };
const effortOptions: Record<Checker, string> = { claude: "effort", codex: "reasoningEffort" };

const settingsSchema = z.object({
  providerInstances: z.record(
    z.string(),
    z.object({
      driver: z.string(),
      enabled: z.boolean().default(true),
      config: z.object({ homePath: z.string().optional() }).optional(),
    }),
  ),
});
const threadSchema = z.object({
  providerInstanceId: z.string(),
  model: z.string(),
  updatedAt: z.string(),
});

async function providersInT3() {
  const home = process.env.T3CODE_HOME ?? join(homedir(), ".t3");
  const text = await readFile(join(home, "userdata", "settings.json"), "utf8").catch(
    (error: unknown) => {
      if (isAbsent(error)) return "{}";
      throw error;
    },
  );
  const { data } = settingsSchema.safeParse(JSON.parse(text));
  return Object.entries(data?.providerInstances ?? {});
}

async function providerFor(project: Project) {
  const { checker, repoPath } = project;
  if (!checker) return undefined;
  const { agent } = checker;
  const chosen = project[`${agent}Folder`];
  const wanted = chosen === null ? folderIn(agent, process.env) : wholePath(chosen);
  const provider = (await providersInT3()).find(
    ([, { driver, enabled, config }]) =>
      enabled &&
      driver === drivers[agent] &&
      wholePath(config?.homePath || folderIn(agent, process.env)) === wanted,
  )?.[0];
  if (provider === undefined) return undefined;
  const models = (await threadsListed(repoPath, threadSchema))
    .filter(({ providerInstanceId }) => providerInstanceId === provider)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .map(({ model }) => model);
  const model = models.find((one) => one.includes(checker.model ?? ""));
  return model === undefined ? undefined : { provider, model, agent, folder: chosen };
}

export const threadsInT3: Threads = {
  async starter(project) {
    const found = await providerFor(project);
    return found ? { agent: found.agent, model: found.model, folder: found.folder } : null;
  },
  async start(project, { title, text, changesCode }) {
    const found = await providerFor(project);
    if (!found) return false;
    const { provider, model, agent } = found;
    const effort = project.checker?.effort;
    const chosen = [
      `--title=${title}`,
      `--provider=${provider}`,
      `--model=${model}`,
      ...(changesCode ? ["--worktree=HEAD"] : []),
      ...(effort ? [`--option=${effortOptions[agent]}=${effort}`] : []),
    ];
    try {
      await run("t3", ["thread", "start", ...chosen, project.repoPath, "-"], {
        cwd: project.repoPath,
        timeout,
        input: text,
      });
      return true;
    } catch (error) {
      console.error("T3 Code didn't start the thread", error instanceof RunError && error.stderr);
      return false;
    }
  },
};
