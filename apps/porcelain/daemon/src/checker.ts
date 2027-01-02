import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Checker, CheckerChoice, CheckerProblem, ProjectChecker } from "@porcelain/contracts";
import { z } from "zod";
import { environmentOf } from "./agent-folders.ts";
import { run, RunError } from "./run.ts";

export type Checked<Value> = { silentFolder?: string | undefined } & (
  | { checkedBy: Checker; value: Value; problem: null }
  | { checkedBy: null; value: null; problem: CheckerProblem }
);

export type AskChecker = <Value>(request: {
  root: string;
  prompt: string;
  schema: z.ZodType<Value>;
  project: ProjectChecker;
  timeout?: number;
  opensFiles?: boolean;
}) => Promise<Checked<Value>>;

const checkTimeout = 5 * 60_000;

const claudeAnswerSchema = z.object({ is_error: z.literal(false), structured_output: z.unknown() });

interface Asked extends Pick<CheckerChoice, "model" | "effort"> {
  root: string;
  prompt: string;
  jsonSchema: string;
  folder: string | null;
  timeout: number;
  opensFiles: boolean;
}

type Ask = (asked: Asked) => Promise<unknown>;

const chosenOptions = ({ model, effort }: Asked) => [
  ...(model === null ? [] : [`--model=${model}`]),
  ...(effort === null ? [] : [`--effort=${effort}`]),
];

const askClaude: Ask = async (asked) => {
  const { root, prompt, jsonSchema, folder, timeout, opensFiles } = asked;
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
      `--tools=${opensFiles ? "Read,Grep,Glob" : ""}`,
      "--output-format=json",
      `--json-schema=${jsonSchema}`,
      ...chosenOptions(asked),
    ],
    { cwd: root, timeout, input: prompt, env },
  );
  return claudeAnswerSchema.parse(JSON.parse(stdout.toString("utf8"))).structured_output;
};

const askCodex: Ask = async (asked) => {
  const { root, prompt, jsonSchema, folder: chosen, timeout } = asked;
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
        ...chosenOptions(asked),
        "-",
      ],
      { cwd: root, timeout, input: prompt, env },
    );
    return JSON.parse(await readFile(answerFile, "utf8")) as unknown;
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
};

const programs = { claude: askClaude, codex: askCodex };

export const askInstalledChecker: AskChecker = async ({
  root,
  prompt,
  schema,
  project,
  timeout = checkTimeout,
  opensFiles = true,
}) => {
  const nobody = { checkedBy: null, value: null, problem: "checker_unavailable" } as const;
  if (project.checker === null) return nobody;
  const { agent, ...choice } = project.checker;
  const folder = project[`${agent}Folder`];
  const jsonSchema = JSON.stringify(z.toJSONSchema(schema, { target: "draft-7" }));
  try {
    const answer = await programs[agent]({
      root,
      prompt,
      jsonSchema,
      folder,
      timeout,
      opensFiles,
      ...choice,
    });
    return { checkedBy: agent, value: schema.parse(answer), problem: null };
  } catch (error) {
    const silentFolder = folder ?? `~/.${agent}`;
    if (error instanceof RunError && error.timedOut) {
      return { ...nobody, silentFolder, problem: "checker_timed_out" };
    }
    console.error(`${agent} gave no answer`, error instanceof RunError ? error.stderr : error);
    return { ...nobody, silentFolder };
  }
};
