import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { AiRequest } from "@quintal/ai/server/claude";

interface Asked<Answer> {
  readonly says: string;
  readonly request: AiRequest<Answer>;
  readonly problems: (answer: Answer) => string[];
  readonly right: Answer;
  readonly wrong: readonly Answer[];
}

export type Ask = <Answer>(asked: Asked<Answer>) => Promise<Answer>;

export interface AiCase {
  readonly id: string;
  readonly times?: number;
  readonly run: (ask: Ask) => Promise<unknown>;
}

export function chosenCases<Case extends { readonly id: string }>(
  all: readonly Case[],
  chosen: readonly string[],
) {
  const cases = all.filter(
    ({ id }) => chosen.length === 0 || chosen.some((start) => id.startsWith(start)),
  );
  if (cases.length === 0) throw new Error(`Cases: ${all.map(({ id }) => id).join(", ")}.`);
  return cases;
}

const answersDirectory = join(import.meta.dirname, "../../.verify/real-ai");

export function answersFile(app: string) {
  mkdirSync(answersDirectory, { recursive: true });
  const time = new Date().toISOString().slice(0, 19).replaceAll(":", "-");
  return join(answersDirectory, `${app}-${time}.jsonl`);
}

export const askNobody: Ask = async ({ says, problems, right, wrong }) => {
  const refused = problems(right);
  if (refused.length > 0) throw new Error(`"${says}" refuses its right answer: ${refused.join()}`);
  const accepted = wrong.find((answer) => problems(answer).length === 0);
  if (accepted) throw new Error(`"${says}" accepts a wrong answer: ${JSON.stringify(accepted)}`);
  return right;
};

const photos = join(import.meta.dirname, "../../.agents/skills/verify/server/photos");

export const photo = (name: string) => ({
  mimeType: "image/jpeg" as const,
  data: readFileSync(join(photos, `${name}.jpg`)).toString("base64"),
});

export const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

const words = (text: string): string[] => plain(text).match(/[a-z]{4,}|\d+(?:[.,]\d+)*/g) ?? [];

export function notInSource(text: string, source: string) {
  const held = words(source);
  return words(text).filter((word) =>
    /^\d/.test(word)
      ? !held.includes(word)
      : !held.some((one) => one.slice(0, 4) === word.slice(0, 4)),
  );
}

export type Language = "en" | "pt-BR";

export function wrongLanguage(text: string, language: Language) {
  const other =
    language === "en"
      ? /\b(você|sua|seu|quantos|quantas|para|com|uma)\b/i
      : /\b(the|your|you|and|with|what|how many)\b/i;
  return other.test(text) ? [`wrong language in "${text}"`] : [];
}

export const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
