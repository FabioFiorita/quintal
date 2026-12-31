import { createHash } from "node:crypto";
import { globSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import type { ClaudeAccount } from "@porcelain/contracts";
import { z } from "zod";
import { outputOf } from "./run.ts";

export type FindClaudeAccounts = () => Promise<ClaudeAccount[]>;

const usualFolder = () => join(homedir(), ".claude");

export const claudeFolder = (env: NodeJS.ProcessEnv) => env.CLAUDE_CONFIG_DIR ?? usualFolder();

const choosesAccount = /^(ANTHROPIC|CLAUDE)/;

function environmentIn(folder: string) {
  const env = { ...process.env };
  for (const name of Object.keys(env)) if (choosesAccount.test(name)) delete env[name];
  if (folder !== usualFolder()) env.CLAUDE_CONFIG_DIR = folder;
  return env;
}

const otherAccounts = [".claude?*/.claude.json", ".config/claude*/.claude.json"];

function claudeFolders() {
  const found = globSync(otherAccounts, { cwd: homedir() }).toSorted();
  const others = found.map((file) => join(homedir(), dirname(file)));
  return [...new Set([usualFolder(), claudeFolder(process.env), ...others])];
}

const signedInSchema = z.object({
  loggedIn: z.literal(true),
  email: z.string().min(1),
  orgId: z.string().nullish(),
});

async function signedInAt(folder: string) {
  const options = { cwd: homedir(), timeout: 10_000, env: environmentIn(folder) };
  const said = await outputOf("claude", ["auth", "status"], options);
  const { data } = signedInSchema.safeParse(JSON.parse(said || "null"));
  if (!data) return [];
  const { email, orgId } = data;
  const id = createHash("sha256").update(`${email} ${orgId}`).digest("hex");
  return [{ id, email, folder }];
}

async function signedIn() {
  const found = (await Promise.all(claudeFolders().map(signedInAt))).flat();
  return found.filter(({ id }, at) => found.findIndex((one) => one.id === id) === at);
}

export const findClaudeAccounts: FindClaudeAccounts = async () =>
  (await signedIn()).map(({ id, email }) => ({ id, email }));

export async function findClaudeEnvironment(account: ClaudeAccount | null) {
  if (account === null) return process.env;
  const found = (await signedIn()).find(({ id }) => id === account.id);
  return found && environmentIn(found.folder);
}

export async function claudeEnvironment(account: ClaudeAccount | null) {
  const env = await findClaudeEnvironment(account);
  if (!env) throw new Error("The project's Claude account isn't signed in on this computer.");
  return env;
}
