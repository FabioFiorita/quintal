import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const minimumLines = 15;
export const similarityLimit = 0.9;

export const copyMessage =
  "Code both products need lives once in packages/<name> (one way to do each thing), so a fix reaches both apps and agents don't copy a second pattern. Move the shared code to packages/<name> and pass each product's wording, settings and hooks in as options, as packages/auth does. Only a file that binds the product to shared code, with nothing left to move, goes on the allowlist in tooling/checks/cross-app-copies.ts, with its reason.";

/**
 * Files at the same path in two products that stay alike on purpose, relative
 * to apps/<product>/. Each one binds the product's own client, hooks, wording
 * or types to shared code, so there is nothing left to move. Keep this short.
 */
export const allowedCopies: readonly { path: string; reason: string }[] = [
  {
    path: "client/src/provider.ts",
    reason: "Gives the product's typed client to its own React context.",
  },
  {
    path: "client/src/errors.ts",
    reason: "Names the product's error classes over @quintal/api's.",
  },
  {
    path: "client/src/features/account/password-reset.ts",
    reason: "Binds @quintal/auth/client's options to the product's client and hooks.",
  },
  {
    path: "client/src/features/account/two-factor.ts",
    reason: "Binds @quintal/auth/client's options to the product's client and hooks.",
  },
  {
    path: "client/src/features/subscription/subscription.ts",
    reason: "Binds @quintal/subscriptions/client's options to the product's client and hooks.",
  },
  {
    path: "mobile/src/features/sign-in/screen.tsx",
    reason: "Passes the product's hooks and wording to @quintal/auth/mobile's sign-in screens.",
  },
  {
    path: "mobile/src/features/account/two-step.tsx",
    reason: "Passes the product's hooks and wording to @quintal/auth/mobile's two-step screen.",
  },
  {
    path: "mobile/src/features/unexpected-error/screen.tsx",
    reason:
      "Passes the product's error reporting and wording to @quintal/integrations/mobile's crash screen.",
  },
  {
    path: "mobile/src/features/update-required/screen.tsx",
    reason:
      "Passes the product's version gate, wording and App Store address to @quintal/ui/mobile's update screen.",
  },
  {
    path: "i18n/src/index.ts",
    reason:
      "Types i18next with the product's own keys; only a product's i18n package imports i18next.",
  },
  {
    path: "server/src/features/accounts/email.spec.ts",
    reason: "Checks each product's own account email wording, sender and colour.",
  },
  {
    path: "site/astro.config.ts",
    reason: "The product's own site configuration: its address and its local analytics module.",
  },
  {
    path: "site/src/integrations/analytics/events.ts",
    reason: "Declares the events the product's site sends.",
  },
  {
    path: "site/src/integrations/startup.ts",
    reason:
      "Picks the site's local or PostHog integrations from the product's own build variable and window name. The adapters, error listeners and build check live in @quintal/integrations/web; a shared site start-up is an open question for the owner.",
  },
];

export function normalizedLines(source: string, products: readonly string[]) {
  const names = new RegExp(products.join("|"), "gi");
  return source
    .split("\n")
    .map((line) => line.trim().replace(names, "<product>"))
    .filter((line) => line !== "");
}

function commonLines(a: readonly string[], b: readonly string[]) {
  let previous = new Uint32Array(b.length + 1);
  let current = new Uint32Array(b.length + 1);
  for (const line of a) {
    for (let j = 1; j <= b.length; j += 1) {
      current[j] =
        line === b[j - 1] ? previous[j - 1]! + 1 : Math.max(previous[j]!, current[j - 1]!);
    }
    [previous, current] = [current, previous];
  }
  return previous[b.length]!;
}

/** Share of lines the two files have in common, in order (0 to 1). */
export function similarity(a: readonly string[], b: readonly string[]) {
  if (a.length + b.length === 0) return 1;
  return (2 * commonLines(a, b)) / (a.length + b.length);
}

export interface Copy {
  path: string;
  products: readonly [string, string];
  similarity: number;
}

/** Same-path .ts and .tsx files in two products that are nearly the same code. */
export function crossAppCopies(files: ReadonlyMap<string, string>): Copy[] {
  const byPath = new Map<string, Map<string, string[]>>();
  const products = [
    ...new Set([...files.keys()].flatMap((path) => /^apps\/([^/]+)\//.exec(path)?.[1] ?? [])),
  ].sort();
  for (const [file, source] of files) {
    const match = /^apps\/([^/]+)\/(.+\.tsx?)$/.exec(file);
    if (!match) continue;
    const [, product = "", path = ""] = match;
    const lines = normalizedLines(source, products);
    if (lines.length < minimumLines) continue;
    const copies = byPath.get(path) ?? new Map<string, string[]>();
    copies.set(product, lines);
    byPath.set(path, copies);
  }
  const found: Copy[] = [];
  for (const [path, copies] of [...byPath].sort(([a], [b]) => a.localeCompare(b))) {
    const entries = [...copies].sort(([a], [b]) => a.localeCompare(b));
    for (let i = 0; i < entries.length; i += 1) {
      for (let j = i + 1; j < entries.length; j += 1) {
        const [first, a] = entries[i]!;
        const [second, b] = entries[j]!;
        const score = similarity(a, b);
        if (score >= similarityLimit) {
          found.push({ path, products: [first, second], similarity: score });
        }
      }
    }
  }
  return found;
}

export function crossAppCopyProblems(
  files: ReadonlyMap<string, string>,
  allowed: readonly { path: string }[] = allowedCopies,
): string[] {
  const copies = crossAppCopies(files);
  const allowedPaths = new Set(allowed.map(({ path }) => path));
  const copied = copies
    .filter(({ path }) => !allowedPaths.has(path))
    .map(
      ({ path, products: [first, second], similarity: score }) =>
        `apps/${first}/${path} and apps/${second}/${path} are ${Math.round(score * 100)}% the same. ${copyMessage}`,
    );
  const stale = allowed
    .filter(({ path }) => !copies.some((copy) => copy.path === path))
    .map(
      ({ path }) =>
        `${path} is on the allowlist in tooling/checks/cross-app-copies.ts, but no two products have it as a copy anymore. Remove it from allowedCopies so the list stays the exceptions that exist.`,
    );
  return [...copied, ...stale];
}

export function appSources(root: string) {
  const paths = execFileSync(
    "git",
    ["ls-files", "--cached", "--others", "--exclude-standard", "--", "apps"],
    { cwd: root, encoding: "utf8" },
  )
    .split("\n")
    .filter(
      (path) =>
        /\.tsx?$/.test(path) && !/(?:^|\/)\.[^/]+\//.test(path) && existsSync(join(root, path)),
    );
  return new Map(paths.map((path) => [path, readFileSync(join(root, path), "utf8")]));
}

if (import.meta.main) {
  const problems = crossAppCopyProblems(
    appSources(fileURLToPath(new URL("../../", import.meta.url))),
  );
  for (const problem of problems) console.error(problem);
  if (problems.length > 0) process.exitCode = 1;
}
