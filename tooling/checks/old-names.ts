import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const oldNamesMessage =
  "Capshug replaces the old app, Meu Medicamento (ItsMedTime in code), and people only ever see the Capshug name (checklist PLT-12). Write Capshug instead.";

const oldName = /meu[\s_.-]*medicamento|its[\s_.-]*med[\s_.-]*time/gi;

export function oldNamesIn(path: string, source: string) {
  return [...source.matchAll(oldName)].map((found) => {
    const line = source.slice(0, found.index).split("\n").length;
    return `${path}:${line} ${found[0]}`;
  });
}

export function capshugCopy(root: string) {
  const copy = ["apps/capshug/i18n/src", "packages/*/src/locales/*", "apps/capshug/*.xcstrings"];
  return execFileSync(
    "git",
    ["ls-files", "--cached", "--others", "--exclude-standard", "--", ...copy],
    { cwd: root, encoding: "utf8" },
  )
    .split("\n")
    .filter((path) => path !== "" && existsSync(join(root, path)));
}

if (import.meta.main) {
  const root = fileURLToPath(new URL("../../", import.meta.url));
  const problems = capshugCopy(root).flatMap((path) =>
    oldNamesIn(path, readFileSync(join(root, path), "utf8")),
  );
  for (const problem of problems) console.error(problem);
  if (problems.length > 0) {
    console.error(oldNamesMessage);
    process.exitCode = 1;
  }
}
