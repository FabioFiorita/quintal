import { readFileSync } from "node:fs";

const screen = /^(?:apps\/[^/]+\/mobile\/src|packages\/[^/]+\/src\/mobile)\/.+\.tsx$/;
const proof =
  /^\s*(?:[-*] )?Verified on (?:Android|iOS)\b.*https:\/\/github\.com\/user-attachments\/assets\/[a-f0-9-]+/im;

export function needsMobileEvidence(files: string[], description: string) {
  return (
    files.some((file) => screen.test(file) && !/\.(spec|test)\.tsx$/.test(file)) &&
    !proof.test(description.replace(/<!--[\s\S]*?-->/g, ""))
  );
}

if (
  import.meta.main &&
  needsMobileEvidence(readFileSync(0, "utf8").split("\n"), process.env.PR_DESCRIPTION ?? "")
) {
  console.error(
    "Exercise the changed screen in the app. Add a line starting with 'Verified on Android' or 'Verified on iOS' with the observed result and a GitHub attachment URL on that line. If blocked, hand off the device check before merging.",
  );
  process.exitCode = 1;
}
