import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { productWording } from "./action-labels.ts";
import { trackedFiles } from "./privacy-guards.ts";

export const doseVerbMessage =
  'A sentence with a _use variant says what someone does with a medicine, and the owner decided a cream is used, not taken. The verb comes from one rule, doseVerb in the product\'s contracts, so each call to such a key passes it: t(key, { context: doseVerb(medicine.form) }), or doseVerb() with no forms, which is "take", where no medicine is known yet.';

type Wording = Readonly<Record<string, string>>;

export function keysWithVerb(english: Wording) {
  return new Set(
    Object.keys(english).flatMap((key) => (key.endsWith("_use") ? [key.slice(0, -4)] : [])),
  );
}

function callArguments(source: string, from: number) {
  let depth = 1;
  let quote: string | null = null;
  for (let at = from; at < source.length; at += 1) {
    const char = source[at];
    if (quote !== null) {
      if (char === "\\") at += 1;
      else if (char === quote) quote = null;
    } else if (char === '"' || char === "'" || char === "`") quote = char;
    else if (char === "(") depth += 1;
    else if (char === ")") {
      depth -= 1;
      if (depth === 0) return source.slice(from, at);
    }
  }
  return source.slice(from);
}

export function callsWithoutVerb(path: string, source: string, keys: ReadonlySet<string>) {
  const call = /\bt\(\s*"([^"]+)"/g;
  return [...source.matchAll(call)].flatMap((found) => {
    const key = found[1] ?? "";
    if (!keys.has(key)) return [];
    const rest = callArguments(source, found.index + found[0].length);
    if (/\bcontext\b/.test(rest)) return [];
    const line = source.slice(0, found.index).split("\n").length;
    return [`${path}:${line} ${key}`];
  });
}

export async function doseVerbProblems(root: string) {
  const files = trackedFiles(root);
  const products = await productWording(root);
  return products.flatMap(({ product, wording }) => {
    const keys = keysWithVerb(wording.en ?? {});
    if (keys.size === 0) return [];
    return files
      .filter((path) => path.startsWith(`apps/${product}/`) && !path.includes("/i18n/"))
      .flatMap((path) => callsWithoutVerb(path, readFileSync(join(root, path), "utf8"), keys));
  });
}

if (import.meta.main) {
  const problems = await doseVerbProblems(fileURLToPath(new URL("../../", import.meta.url)));
  for (const problem of problems) console.error(problem);
  if (problems.length > 0) {
    console.error(doseVerbMessage);
    process.exitCode = 1;
  }
}
