import { execFileSync } from "node:child_process";
import { globSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

export interface PhoneRelease {
  readonly mobile: URL;
  readonly env: Readonly<Record<string, string>>;
  readonly includes: readonly string[];
  readonly excludes: readonly string[];
}

export function bundledSources(output: string) {
  return globSync("**/*.hbc.map", { cwd: output }).flatMap((map) => {
    const { sources } = JSON.parse(readFileSync(join(output, map), "utf8")) as {
      sources: string[];
    };
    return sources.map((source) => source.replaceAll("\\", "/"));
  });
}

function endsWithName(paths: readonly string[], name: string) {
  return paths.some((path) => path.endsWith(name));
}

export function unknownExcludes(excludes: readonly string[], files: readonly string[]) {
  return excludes
    .filter((name) => !endsWithName(files, name))
    .map(
      (name) =>
        `The release check excludes ${name}, but no file in this product or packages/ ends with it, so it guards nothing. Name the file as it is on disk, extension included.`,
    );
}

function productAndPackageFiles(mobile: URL) {
  const root = fileURLToPath(new URL("../../../", mobile));
  const product = relative(root, fileURLToPath(new URL("../", mobile)));
  return execFileSync(
    "git",
    ["ls-files", "--cached", "--others", "--exclude-standard", "--", product, "packages"],
    { cwd: root, encoding: "utf8" },
  )
    .split("\n")
    .filter(Boolean);
}

export function releaseProblems(
  sources: readonly string[],
  { includes, excludes }: Pick<PhoneRelease, "includes" | "excludes">,
) {
  return [
    ...includes
      .filter((name) => !endsWithName(sources, name))
      .map((name) => `The Android release bundle is missing ${name}.`),
    ...excludes
      .filter((name) => endsWithName(sources, name))
      .map((name) => `The Android release bundle includes development code from ${name}.`),
  ];
}

export function checkFeaturesLoadInNode(mobile: URL) {
  const features = new URL("features.ts", mobile).href;
  try {
    execFileSync(
      process.execPath,
      ["--input-type=module", "-e", `(await import(${JSON.stringify(features)})).features();`],
      { cwd: mobile, stdio: "pipe" },
    );
  } catch (error) {
    const output = (error as { stderr?: Buffer }).stderr?.toString().trim() ?? String(error);
    throw new Error(
      `features.ts must load in plain Node, because the verify skill's \`features\` command imports it there to list what the app defines. Import only modules Node can run (no .tsx or React Native code), such as @quintal/integrations/mobile/error-context instead of @quintal/integrations/mobile.\n${output}`,
    );
  }
}

export function checkPhoneRelease(release: PhoneRelease) {
  checkFeaturesLoadInNode(release.mobile);
  const unknown = unknownExcludes(release.excludes, productAndPackageFiles(release.mobile));
  if (unknown.length) throw new Error(unknown.join("\n"));
  const verify = new URL(".verify/", release.mobile);
  mkdirSync(verify, { recursive: true });
  const output = mkdtempSync(fileURLToPath(new URL("release-", verify)));
  try {
    execFileSync(
      "pnpm",
      [
        "exec",
        "expo",
        "export",
        "--platform",
        "android",
        "--source-maps",
        "--max-workers",
        "2",
        "--output-dir",
        output,
      ],
      {
        cwd: release.mobile,
        stdio: "inherit",
        env: {
          ...process.env,
          NODE_ENV: "production",
          APP_VARIANT: "preview",
          EXPO_NO_DOTENV: "1",
          EXPO_NO_TELEMETRY: "1",
          EXPO_OFFLINE: "1",
          ...release.env,
        },
      },
    );
    const problems = releaseProblems(bundledSources(output), release);
    if (problems.length) throw new Error(problems.join("\n"));
  } finally {
    rmSync(output, { recursive: true, force: true });
  }
}
