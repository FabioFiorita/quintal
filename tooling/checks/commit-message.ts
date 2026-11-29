import { readFileSync } from "node:fs";

const gitGenerated = /^(?:Merge |Revert "|fixup! |squash! )/;
const conventional =
  /^(?:feat|fix|docs|style|refactor|perf|test|build|ci|chore|revert)(?:\([^()\s]+\))?!?: .*\S/;

export function isConventionalCommit(message: string): boolean {
  const firstLine = message.split(/\r?\n/, 1)[0] ?? "";
  return gitGenerated.test(firstLine) || conventional.test(firstLine);
}

function checkCommitMessage(path: string | undefined): string | undefined {
  if (!path) return "Expected a commit message file path.";

  let message: string;
  try {
    message = readFileSync(path, "utf8");
  } catch {
    return "Could not read the commit message file.";
  }

  if (!isConventionalCommit(message)) {
    return 'Use a Conventional Commit subject such as "feat(scope): add a feature".';
  }
}

if (import.meta.main) {
  const error = checkCommitMessage(process.argv[2]);
  if (error) {
    console.error(error);
    process.exitCode = 1;
  }
}
