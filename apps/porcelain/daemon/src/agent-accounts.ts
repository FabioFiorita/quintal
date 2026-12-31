import { createHash } from "node:crypto";
import { globSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import type { AgentAccount, Checker } from "@porcelain/contracts";
import { z } from "zod";
import { isAbsent } from "./git/paths.ts";
import { outputOf } from "./run.ts";

export type FindAccounts = (agent: Checker) => Promise<AgentAccount[]>;

interface SignedIn {
  email: string;
  organization: string;
}

interface Program {
  usual: string;
  variable: string;
  others: readonly string[];
  choosesAccount: RegExp;
  whoIn: (folder: string) => Promise<SignedIn | undefined>;
}

const claudeStatusSchema = z.object({
  loggedIn: z.literal(true),
  email: z.string().min(1),
  orgId: z.string().nullish(),
});

async function whoInClaude(folder: string) {
  const options = { cwd: homedir(), timeout: 10_000, env: environmentIn("claude", folder) };
  const said = await outputOf("claude", ["auth", "status"], options);
  const { data } = claudeStatusSchema.safeParse(JSON.parse(said || "null"));
  return data && { email: data.email, organization: `${data.orgId}` };
}

const codexSignInSchema = z.object({
  tokens: z.object({ id_token: z.string(), account_id: z.string() }),
});
const codexPersonSchema = z.object({ email: z.string().min(1) });

async function whoInCodex(folder: string) {
  const kept = await readFile(join(folder, "auth.json"), "utf8").catch((error: unknown) => {
    if (isAbsent(error)) return "null";
    throw error;
  });
  const { data } = codexSignInSchema.safeParse(JSON.parse(kept));
  if (!data) return undefined;
  const [, person = ""] = data.tokens.id_token.split(".");
  const said = Buffer.from(person, "base64url").toString("utf8");
  const { data: known } = codexPersonSchema.safeParse(JSON.parse(said || "null"));
  return known && { email: known.email, organization: `${data.tokens.account_id} in Codex` };
}

const programs: Record<Checker, Program> = {
  claude: {
    usual: ".claude",
    variable: "CLAUDE_CONFIG_DIR",
    others: [".claude?*/.claude.json", ".config/claude*/.claude.json"],
    choosesAccount: /^(ANTHROPIC|CLAUDE)/,
    whoIn: whoInClaude,
  },
  codex: {
    usual: ".codex",
    variable: "CODEX_HOME",
    others: [".codex?*/auth.json", ".config/codex*/auth.json"],
    choosesAccount: /^(OPENAI|CODEX)/,
    whoIn: whoInCodex,
  },
};

const usualFolder = (agent: Checker) => join(homedir(), programs[agent].usual);

export const folderIn = (agent: Checker, env: NodeJS.ProcessEnv) =>
  env[programs[agent].variable] ?? usualFolder(agent);

function environmentIn(agent: Checker, folder: string) {
  const { variable, choosesAccount } = programs[agent];
  const env = { ...process.env };
  for (const name of Object.keys(env)) if (choosesAccount.test(name)) delete env[name];
  if (folder !== usualFolder(agent)) env[variable] = folder;
  return env;
}

async function signedIn(agent: Checker) {
  const { others, whoIn } = programs[agent];
  const files = globSync([...others], { cwd: homedir() }).toSorted();
  const folders = new Set([
    usualFolder(agent),
    folderIn(agent, process.env),
    ...files.map((file) => join(homedir(), dirname(file))),
  ]);
  const found = await Promise.all(
    [...folders].map(async (folder) => {
      const who = await whoIn(folder);
      if (!who) return [];
      const { email, organization } = who;
      const id = createHash("sha256").update(`${email} ${organization}`).digest("hex");
      return [{ id, email, folder }];
    }),
  );
  return found.flat().filter(({ id }, at, all) => all.findIndex((one) => one.id === id) === at);
}

export const findAccounts: FindAccounts = async (agent) =>
  (await signedIn(agent)).map(({ id, email }) => ({ id, email }));

export async function findEnvironment(agent: Checker, account: AgentAccount | null) {
  if (account === null) return process.env;
  const found = (await signedIn(agent)).find(({ id }) => id === account.id);
  return found && environmentIn(agent, found.folder);
}

export async function environmentOf(agent: Checker, account: AgentAccount | null) {
  const env = await findEnvironment(agent, account);
  if (!env) throw new Error(`The project's ${agent} account isn't signed in on this computer.`);
  return env;
}
