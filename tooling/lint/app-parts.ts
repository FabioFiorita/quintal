import { execFileSync } from "node:child_process";

export const appParts = [
  "contracts",
  "server",
  "client",
  "i18n",
  "web",
  "site",
  "desktop",
  "mobile",
] as const;

export type AppPart = (typeof appParts)[number];

export const frontendParts = ["web", "site", "mobile"] as const satisfies readonly AppPart[];
export const browserParts = ["web", "site"] as const satisfies readonly AppPart[];
export const webUiParts = ["web", "site", "desktop"] as const satisfies readonly AppPart[];

export function partsGlob(parts: readonly AppPart[]): string {
  return `apps/*/{${parts.join(",")}}`;
}

export function unknownAppParts(paths: readonly string[]): string[] {
  const known = new Set<string>(appParts);
  const folders = new Set(
    paths
      .map((path) => path.split("/"))
      .filter(
        (segments) =>
          segments[0] === "apps" && segments.length > 3 && !segments[1]?.startsWith("."),
      )
      .map((segments) => segments.slice(0, 3).join("/")),
  );
  return [...folders]
    .filter((folder) => !known.has(folder.split("/")[2] ?? ""))
    .sort()
    .map(
      (folder) =>
        `${folder} is a new kind of app part. Ask the owner; once approved, add it to the list in tooling/lint/app-parts.ts and make the lint rules cover it.`,
    );
}

export function repositoryAppPaths(cwd?: string): string[] {
  return execFileSync(
    "git",
    ["ls-files", "--cached", "--others", "--exclude-standard", "--", "apps"],
    { cwd, encoding: "utf8" },
  )
    .split("\n")
    .filter(Boolean);
}

if (import.meta.main) {
  const problems = unknownAppParts(repositoryAppPaths());
  for (const problem of problems) console.error(problem);
  if (problems.length > 0) process.exitCode = 1;
}
