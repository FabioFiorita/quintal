import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

export const appParts = [
  "contracts",
  "server",
  "daemon",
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

/** The shared package each part starts from, so every product is built the same way. */
const startsFrom: Partial<Record<AppPart, string>> = {
  server: "@quintal/server",
  i18n: "@quintal/i18n",
  web: "@quintal/web",
  site: "@quintal/landing",
  desktop: "@quintal/desktop",
  mobile: "@quintal/phone",
};

export function partsWithTheirOwnStart(
  paths: readonly string[],
  packageNames: (manifest: string) => readonly string[],
): string[] {
  return paths.flatMap((path) => {
    const [, app, part, file, deeper] = path.split("/");
    const shared = startsFrom[part as AppPart];
    if (file !== "package.json" || deeper || !shared) return [];
    if (packageNames(path).includes(shared)) return [];
    return `apps/${app}/${part} doesn't use ${shared}. Start it the way the other products do, and move what only it needs into that package as an option.`;
  });
}

function dependenciesOf(manifest: string): string[] {
  const { dependencies = {}, devDependencies = {} } = JSON.parse(
    readFileSync(manifest, "utf8"),
  ) as {
    dependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
  };
  return Object.keys({ ...dependencies, ...devDependencies });
}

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

function repositoryAppPaths(): string[] {
  return execFileSync(
    "git",
    ["ls-files", "--cached", "--others", "--exclude-standard", "--", "apps"],
    { encoding: "utf8" },
  )
    .split("\n")
    .filter(Boolean);
}

if (import.meta.main) {
  const paths = repositoryAppPaths();
  const problems = [...unknownAppParts(paths), ...partsWithTheirOwnStart(paths, dependenciesOf)];
  for (const problem of problems) console.error(problem);
  if (problems.length > 0) process.exitCode = 1;
}
