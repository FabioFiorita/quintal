import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Checker, CheckerProblem } from "@porcelain/contracts";
import { z } from "zod";
import { run, RunError } from "../../run.ts";

export type Checked<Value> =
  | { checkedBy: Checker; value: Value; problem: null }
  | { checkedBy: null; value: null; problem: CheckerProblem };

export type AskChecker = <Value>(request: {
  root: string;
  prompt: string;
  schema: z.ZodType<Value>;
  quick?: boolean;
}) => Promise<Checked<Value>>;

const checkTimeout = 5 * 60_000;
const quickTimeout = 2 * 60_000;
const timeoutFor = (quick: boolean) => (quick ? quickTimeout : checkTimeout);

const checkerEnvironment = { ...process.env, CLAUDECODE: undefined };

const claudeAnswerSchema = z.object({ is_error: z.literal(false), structured_output: z.unknown() });

interface Asked {
  root: string;
  prompt: string;
  jsonSchema: string;
  quick: boolean;
}

type Ask = (asked: Asked) => Promise<unknown>;

const askClaude: Ask = async ({ root, prompt, jsonSchema, quick }) => {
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
      ...(quick ? ["--model=sonnet", "--effort=low"] : []),
    ],
    { cwd: root, timeout: timeoutFor(quick), input: prompt, env: checkerEnvironment },
  );
  return claudeAnswerSchema.parse(JSON.parse(stdout.toString("utf8"))).structured_output;
};

const askCodex: Ask = async ({ root, prompt, jsonSchema, quick }) => {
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
        "--skip-git-repo-check",
        ...(quick ? ["--config=model_reasoning_effort=low"] : []),
        "--color=never",
        `--cd=${root}`,
        `--output-schema=${schemaFile}`,
        `--output-last-message=${answerFile}`,
        "-",
      ],
      { cwd: root, timeout: timeoutFor(quick), input: prompt, env: checkerEnvironment },
    );
    return JSON.parse(await readFile(answerFile, "utf8")) as unknown;
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
};

const checkers: readonly (readonly [Checker, Ask])[] = [
  ["claude", askClaude],
  ["codex", askCodex],
];

export const askInstalledChecker: AskChecker = async ({ root, prompt, schema, quick = false }) => {
  const jsonSchema = JSON.stringify(z.toJSONSchema(schema, { target: "draft-7" }));
  for (const [checkedBy, ask] of checkers) {
    try {
      const value = schema.parse(await ask({ root, prompt, jsonSchema, quick }));
      return { checkedBy, value, problem: null };
    } catch (error) {
      if (error instanceof RunError && error.timedOut) {
        return { checkedBy: null, value: null, problem: "checker_timed_out" };
      }
      console.error(
        `${checkedBy} gave no answer`,
        error instanceof RunError ? error.stderr : error,
      );
    }
  }
  return { checkedBy: null, value: null, problem: "checker_unavailable" };
};
