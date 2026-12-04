import { execFileSync } from "node:child_process";
import { globSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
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

export function releaseProblems(
  sources: readonly string[],
  { includes, excludes }: Pick<PhoneRelease, "includes" | "excludes">,
) {
  return [
    ...includes
      .filter((name) => !sources.some((source) => source.endsWith(name)))
      .map((name) => `The Android release bundle is missing ${name}.`),
    ...excludes
      .filter((name) => sources.some((source) => source.endsWith(name)))
      .map((name) => `The Android release bundle includes development code from ${name}.`),
  ];
}

export function checkPhoneRelease(release: PhoneRelease) {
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
