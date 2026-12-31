import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Checker, CheckerProblem, ProjectFolders } from "@porcelain/contracts";
import { z } from "zod";
import { environmentOf } from "../../agent-folders.ts";
import { run, RunError } from "../../run.ts";

export type Checked<Value> = { silentFolder?: string | undefined } & (
  | { checkedBy: Checker; value: Value; problem: null }
  | { checkedBy: null; value: null; problem: CheckerProblem }
);

export type AskChecker = <Value>(request: {
  root: string;
  prompt: string;
  schema: z.ZodType<Value>;
  project: ProjectFolders;
}) => Promise<Checked<Value>>;

const checkTimeout = 5 * 60_000;

const claudeAnswerSchema = z.object({ is_error: z.literal(false), structured_output: z.unknown() });

interface Asked {
  root: string;
  prompt: string;
  jsonSchema: string;
  folder: string | null;
}

type Ask = (asked: Asked) => Promise<unknown>;

const askClaude: Ask = async ({ root, prompt, jsonSchema, folder }) => {
  const env = { ...environmentOf("claude", folder), CLAUDECODE: undefined };
  const { stdout } = await run(
    "claude",
    [
      "--print",
      "--restricted",
      "--strict-mcp-config",
      "--disable-slash-commands",
      "--no-session-persistence",
      "--permission-mode=dontAsk",
      "--tools=Read,Grep,Glob",
      "--output-format=json",
      `--json-schema=${jsonSchema}`,
    ],
    { cwd: root, timeout: checkTimeout, input: prompt, env },
  );
  return claudeAnswerSchema.parse(JSON.parse(stdout.toString("utf8"))).structured_output;
};

const askCodex: Ask = async ({ root, prompt, jsonSchema, folder: chosen }) => {
  const env = { ...environmentOf("codex", chosen), CLAUDECODE: undefined };
  const folder = await mkdtemp(join(tmpdir(), "porcelain-check-"));
  try {
    const schemaFile = join(folder, "schema.json");
    const answerFile = join(folder, "answer.json");
    await writeFile(schemaFile, jsonSchema);
    await run(
      "codex",
      [
        "exec",
        "--sandbox=read-only",
        "--ephemeral",
        "--ignore-user-config",
        "--color=never",
        `--cd=${root}`,
        `--output-schema=${schemaFile}`,
        `--output-last-message=${answerFile}`,
        "-",
      ],
      { cwd: root, timeout: checkTimeout, input: prompt, env },
    );
    return JSON.parse(await readFile(answerFile, "utf8")) as unknown;
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
};

export const askInstalledChecker: AskChecker = async ({ root, prompt, schema, project }) => {
  const jsonSchema = JSON.stringify(z.toJSONSchema(schema, { target: "draft-7" }));
  const checkers = [
    { checkedBy: "claude", ask: askClaude, folder: project.claudeFolder },
    { checkedBy: "codex", ask: askCodex, folder: project.codexFolder },
  ] as const;
  const chosen = checkers.filter(({ folder }) => folder !== null);
  const silentFolder = chosen.map(({ folder }) => folder).join(", ") || undefined;
  const nobody = { checkedBy: null, value: null, silentFolder } as const;
  for (const { checkedBy, ask, folder } of chosen.length > 0 ? chosen : checkers) {
    try {
      const value = schema.parse(await ask({ root, prompt, jsonSchema, folder }));
      return { checkedBy, value, problem: null };
    } catch (error) {
      if (error instanceof RunError && error.timedOut) {
        return { ...nobody, problem: "checker_timed_out" };
      }
      console.error(
        `${checkedBy} gave no answer`,
        error instanceof RunError ? error.stderr : error,
      );
    }
  }
  return { ...nobody, problem: "checker_unavailable" };
};
