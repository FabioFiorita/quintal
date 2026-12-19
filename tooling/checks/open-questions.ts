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

if (import.meta.main) {
  const questions = openQuestions(process.env.PR_DESCRIPTION ?? "");
  if (questions.length > 0) {
    console.error(
      [
        "This pull request can't merge while it has open questions:",
        ...questions.map((question) => `- ${question}`),
        'Open questions wait for the owner so an agent doesn\'t pick the answer. When the owner answers, quote their words in the description and remove the question from "Open questions"; editing the description reruns this check.',
      ].join("\n"),
    );
    process.exitCode = 1;
  }
}
