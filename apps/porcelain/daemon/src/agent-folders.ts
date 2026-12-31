import { homedir } from "node:os";
import { join, resolve } from "node:path";
import type { Checker } from "@porcelain/contracts";

const programs: Record<Checker, { usual: string; variable: string; choosesAccount: RegExp }> = {
  claude: {
    usual: ".claude",
    variable: "CLAUDE_CONFIG_DIR",
    choosesAccount: /^(ANTHROPIC|CLAUDE)/,
  },
  codex: { usual: ".codex", variable: "CODEX_HOME", choosesAccount: /^(OPENAI|CODEX)/ },
};

const usualFolder = (agent: Checker) => join(homedir(), programs[agent].usual);

export const wholePath = (folder: string) => resolve(homedir(), folder.replace(/^~\/*/, ""));

export const folderIn = (agent: Checker, env: NodeJS.ProcessEnv) =>
  env[programs[agent].variable] ?? usualFolder(agent);

export function environmentOf(agent: Checker, chosen: string | null) {
  if (chosen === null) return process.env;
  const { variable, choosesAccount } = programs[agent];
  const env = { ...process.env };
  for (const name of Object.keys(env)) if (choosesAccount.test(name)) delete env[name];
  const folder = wholePath(chosen);
  if (folder !== usualFolder(agent)) env[variable] = folder;
  return env;
}
