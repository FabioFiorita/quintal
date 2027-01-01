import { execFileSync } from "node:child_process";

const heading = /^(#{1,6})\s+(.*?)\s*#*\s*$/;
const listItem = /^\s*(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?(\S.*)$/;
const noQuestions = /^none(?:\.|$)/i;

export function openQuestions(description: string) {
  const lines = description.replace(/<!--[\s\S]*?-->/g, "").split(/\r?\n/);
  const questions: string[] = [];
  let level: number | undefined;
  for (const line of lines) {
    const title = heading.exec(line);
    if (title) {
      const depth = title[1]?.length ?? 0;
      if (level !== undefined && depth <= level) level = undefined;
      if (/\bopen questions\b/i.test(title[2] ?? "")) level = depth;
      continue;
    }
    const item = level === undefined ? null : listItem.exec(line);
    if (item?.[1] && !noQuestions.test(item[1].trim())) questions.push(item[1]);
  }
  return questions;
}

/** What GitHub shows beside the pull request. It can't merge until this says success. */
export function questionsStatus(description: string) {
  const { length } = openQuestions(description);
  if (length === 0) return { state: "success", description: "No open questions" };
  const waiting = length === 1 ? "1 question waits" : `${length} questions wait`;
  return {
    state: "pending",
    description: `${waiting} for the owner. Quote the answer in the description and delete the question.`,
  };
}

if (import.meta.main) {
  const { PR_DESCRIPTION = "", REPOSITORY, COMMIT } = process.env;
  const { state, description } = questionsStatus(PR_DESCRIPTION);
  const fields = { context: "questions", state, description };
  const args = Object.entries(fields).flatMap(([name, value]) => ["-f", `${name}=${value}`]);
  execFileSync("gh", ["api", `repos/${REPOSITORY}/statuses/${COMMIT}`, "--silent", ...args], {
    stdio: "inherit",
  });
  console.log(`${state}: ${description}`);
}
