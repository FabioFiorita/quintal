import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createClaudeModel } from "@quintal/ai/server/claude";
import type { AiCase, Ask } from "./ai-cases.ts";

const answersDirectory = fileURLToPath(new URL("../../.verify/real-ai/", import.meta.url));
const spendingFile = join(homedir(), ".cache/quintal/real-ai-spending.json");
const dollarsPerMonth = 5;
/** Claude Haiku 5.5, for prompts up to 100,000 tokens. */
const dollarsPerToken = { input: 0.1 / 1_000_000, output: 0.5 / 1_000_000 };
const casesAtOnce = 4;

const month = () => new Date().toISOString().slice(0, 7);

function spending(): Record<string, number> {
  try {
    return JSON.parse(readFileSync(spendingFile, "utf8")) as Record<string, number>;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return {};
    throw error;
  }
}

function spend(dollars: number) {
  const spent = spending();
  mkdirSync(dirname(spendingFile), { recursive: true });
  const now = { ...spent, [month()]: (spent[month()] ?? 0) + dollars };
  writeFileSync(spendingFile, JSON.stringify(now));
}

interface StreamedUsage {
  readonly input_tokens?: number;
  readonly output_tokens?: number;
}

function costOf(stream: string) {
  let input = 0;
  let output = 0;
  for (const line of stream.split("\n")) {
    if (!line.startsWith("data: ")) continue;
    const event = JSON.parse(line.slice("data: ".length)) as {
      message?: { usage?: StreamedUsage };
      usage?: StreamedUsage;
    };
    const usage = event.message?.usage ?? event.usage;
    input = usage?.input_tokens ?? input;
    output = usage?.output_tokens ?? output;
  }
  return input * dollarsPerToken.input + output * dollarsPerToken.output;
}

/** Counts what every request costs, and sends none once this month's limit is reached. */
function countSpending() {
  const network = globalThis.fetch;
  let dollars = 0;
  globalThis.fetch = async (input, init) => {
    if ((spending()[month()] ?? 0) >= dollarsPerMonth) {
      throw new Error(`This machine spent its $${dollarsPerMonth} on real AI checks this month.`);
    }
    const response = await network(input, init);
    const text = await response.text();
    const cost = response.ok ? costOf(text) : 0;
    dollars += cost;
    spend(cost);
    const contentType = response.headers.get("content-type") ?? "text/event-stream";
    return new Response(text, {
      status: response.status,
      headers: { "content-type": contentType },
    });
  };
  return () => dollars;
}

/** Sends the product's own AI requests to the real model and checks each answer. */
export async function realAi(app: string, all: readonly AiCase[], chosen: readonly string[]) {
  const cases = all.filter(
    ({ id }) => chosen.length === 0 || chosen.some((start) => id.startsWith(start)),
  );
  if (cases.length === 0) throw new Error(`Cases: ${all.map(({ id }) => id).join(", ")}.`);
  const key = process.env["ANTHROPIC_API_KEY"] ?? readFileSync(0, "utf8").trim();
  if (!key) throw new Error("Put the key in ANTHROPIC_API_KEY, or send it on stdin.");

  const dollars = countSpending();
  const model = createClaudeModel(key);
  mkdirSync(answersDirectory, { recursive: true });
  const time = new Date().toISOString().slice(0, 19).replaceAll(":", "-");
  const answers = join(answersDirectory, `${app}-${time}.jsonl`);
  const failures: string[] = [];
  let asked = 0;

  const askIn =
    (id: string): Ask =>
    async ({ says, request, problems }) => {
      asked += 1;
      const about = `${id}: "${says}"`;
      const answer = await model.generate(request).catch((error: Error) => {
        const cause = error.cause instanceof Error ? error.cause.message : error.message;
        failures.push(`${about}\n  no answer: ${cause.replaceAll(key, "[key]")}`);
        throw error;
      });
      const found = problems(answer);
      appendFileSync(answers, `${JSON.stringify({ id, says, problems: found, answer })}\n`);
      if (found.length > 0) failures.push([about, ...found].join("\n  "));
      return answer;
    };

  const waiting = cases.flatMap((one) => Array.from({ length: one.times ?? 1 }, () => one));
  await Promise.all(
    Array.from({ length: casesAtOnce }, async () => {
      for (let one = waiting.shift(); one; one = waiting.shift()) {
        const { id, run } = one;
        await run(askIn(id)).catch((error: Error) => {
          if (!failures.some((failure) => failure.startsWith(id))) throw error;
        });
      }
    }),
  );
  const summary = `${asked - failures.length} of ${asked} answers were right, for $${dollars().toFixed(3)}. Read them in ${answers}`;
  if (failures.length > 0) throw new Error([...failures.sort(), summary].join("\n\n"));
  return summary;
}
