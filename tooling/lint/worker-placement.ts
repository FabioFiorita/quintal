import { globSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { type ParseError, parse, printParseErrorCode } from "jsonc-parser";

export const serverConfigsGlob = "apps/*/server/wrangler.jsonc";

const decision =
  'API Workers use Smart Placement so Cloudflare can run each request near the D1 database instead of near the visitor, saving a long round trip per query. Set "placement": { "mode": "smart" } once at the top level; every env inherits it.';

interface WorkerConfig {
  placement?: { mode?: string };
  env?: Record<string, { placement?: unknown }>;
}

export function placementProblems(path: string, text: string): string[] {
  const errors: ParseError[] = [];
  const worker = parse(text, errors, { allowTrailingComma: true }) as WorkerConfig;
  if (errors.length > 0) {
    return errors.map(
      ({ error, offset }) =>
        `${path} could not be read: ${printParseErrorCode(error)} at ${offset}.`,
    );
  }
  const problems: string[] = [];
  if (worker.placement?.mode !== "smart") {
    problems.push(`${path} does not turn on Smart Placement. ${decision}`);
  }
  for (const [name, env] of Object.entries(worker.env ?? {})) {
    if ("placement" in env) {
      problems.push(
        `${path} sets its own placement in env.${name}. ${decision} Remove the placement from env.${name}.`,
      );
    }
  }
  return problems;
}

export function repositoryPlacementProblems(root: string): string[] {
  return globSync(serverConfigsGlob, { cwd: root })
    .sort()
    .flatMap((path) => placementProblems(path, readFileSync(join(root, path), "utf8")));
}

if (import.meta.main) {
  const problems = repositoryPlacementProblems(process.cwd());
  for (const problem of problems) console.error(problem);
  if (problems.length > 0) process.exitCode = 1;
}
