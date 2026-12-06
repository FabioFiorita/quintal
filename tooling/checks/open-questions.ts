const heading = /^(#{1,6})\s+(.*?)\s*#*\s*$/;
const listItem = /^\s*(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?(\S.*)$/;
const noQuestions = /^none\.?$/i;

export interface OpenQuestions {
  section: boolean;
  questions: string[];
}

export function openQuestions(description: string): OpenQuestions {
  const lines = description.replace(/<!--[\s\S]*?-->/g, "").split(/\r?\n/);
  const questions: string[] = [];
  let section = false;
  let level: number | undefined;
  for (const line of lines) {
    const title = heading.exec(line);
    if (title) {
      const depth = title[1]?.length ?? 0;
      if (level !== undefined && depth <= level) level = undefined;
      if (title[2]?.toLowerCase() === "open questions") {
        section = true;
        level = depth;
      }
      continue;
    }
    const item = level === undefined ? null : listItem.exec(line);
    if (item?.[1] && !noQuestions.test(item[1].trim())) questions.push(item[1]);
  }
  return { section, questions };
}

export function openQuestionsProblem(description: string): string | undefined {
  const { section, questions } = openQuestions(description);
  if (!section) {
    return 'This pull request has no "## Open questions" section. The section is how the owner sees what an agent couldn\'t decide, so a missing or renamed heading would hide questions and let the pull request merge. Add "## Open questions" with "None." under it, or list each question for the owner as a bullet with your recommendation.';
  }
  if (questions.length === 0) return undefined;
  return [
    "This pull request can't merge while it has open questions:",
    ...questions.map((question) => `- ${question}`),
    'Open questions wait for the owner so an agent doesn\'t pick the answer. When the owner answers, quote their words in the description and remove the question from "Open questions"; editing the description reruns this check.',
  ].join("\n");
}

if (import.meta.main) {
  const problem = openQuestionsProblem(process.env.PR_DESCRIPTION ?? "");
  if (problem) {
    console.error(problem);
    process.exitCode = 1;
  }
}
