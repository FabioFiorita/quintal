import { execFileSync } from "node:child_process";
import type { AppPart } from "./app-parts.ts";

const verifySurfaces = [
  "web",
  "site",
  "desktop",
  "mobile",
  "server",
] as const satisfies readonly AppPart[];

const skill = ".agents/skills/verify";

export function verifySkillProblems(paths: readonly string[]): string[] {
  const files = new Set(paths);
  const extraSkills = new Set(
    paths.flatMap((path) => /^\.agents\/skills\/verify-[^/]+/.exec(path)?.[0] ?? []),
  );
  const surfaces = new Set(
    paths.flatMap((path) => {
      const [, product, surface] = /^apps\/([^./][^/]*)\/([^/]+)\/./.exec(path) ?? [];
      return (verifySurfaces as readonly (string | undefined)[]).includes(surface)
        ? [`${surface}/${product}`]
        : [];
    }),
  );
  return [
    ...[...extraSkills]
      .sort()
      .map(
        (extra) =>
          `${extra} is a second verify skill. ${skill} checks every product on every surface, so move the setup to ${skill}/<surface>/<product>.ts and its notes to the .md beside it.`,
      ),
    ...[...surfaces]
      .filter((surface) => !files.has(`${skill}/${surface}.ts`))
      .sort()
      .map(
        (surface) =>
          `The verify skill can't check a product's surface without ${skill}/${surface}.ts. Add it, and export it from the apps.ts beside it.`,
      ),
  ];
}

if (import.meta.main) {
  const paths = execFileSync(
    "git",
    ["ls-files", "--cached", "--others", "--exclude-standard", "--", "apps", ".agents/skills"],
    { encoding: "utf8" },
  )
    .split("\n")
    .filter(Boolean);
  const problems = verifySkillProblems(paths);
  for (const problem of problems) console.error(problem);
  if (problems.length > 0) process.exitCode = 1;
}
