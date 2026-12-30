import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { AiRequest } from "@quintal/ai/server/claude";

/** One request to the model, and how to tell a right answer from a wrong one. */
interface Asked<Answer> {
  readonly says: string;
  readonly request: AiRequest<Answer>;
  /** What is wrong with an answer, one line each. Nothing means it's right. */
  readonly problems: (answer: Answer) => string[];
  /** An answer `problems` accepts. */
  readonly right: Answer;
  /** Answers `problems` must refuse. */
  readonly wrong: readonly Answer[];
}

export type Ask = <Answer>(asked: Asked<Answer>) => Promise<Answer>;

export interface AiCase {
  readonly id: string;
  /** How many times the real check runs it, for answers that vary. */
  readonly times?: number;
  /** Asks once, or once per message of a conversation. */
  readonly run: (ask: Ask) => Promise<unknown>;
}

/** Tests the cases without a model: each accepts its right answer and refuses its wrong ones. */
export const askNobody: Ask = async ({ says, problems, right, wrong }) => {
  const refused = problems(right);
  if (refused.length > 0) throw new Error(`"${says}" refuses its right answer: ${refused.join()}`);
  const accepted = wrong.find((answer) => problems(answer).length === 0);
  if (accepted) throw new Error(`"${says}" accepts a wrong answer: ${JSON.stringify(accepted)}`);
  return right;
};

const photos = join(import.meta.dirname, "../../.agents/skills/verify-server/photos");

export const photo = (name: string) => ({
  mimeType: "image/jpeg" as const,
  data: readFileSync(join(photos, `${name}.jpg`)).toString("base64"),
});

export const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

const words = (text: string): string[] => plain(text).match(/[a-z]{4,}|\d+(?:[.,]\d+)*/g) ?? [];

/** Words and numbers the source doesn't hold. Words match by their start, so "bananas" is "banana". */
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
