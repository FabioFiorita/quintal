import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { trackedFiles } from "./privacy-guards.ts";

export const doseVerbMessage =
  'A sentence with a _use variant says what someone does with a medicine, and the owner decided that creams, sprays, drops, inhalers and suppositories are used, patches are applied and injections are injected, not taken. The verb comes from one rule, doseVerb in the product\'s contracts, so each call to such a key passes it: t(key, { context: doseVerb(medicine.form) }), or doseVerb() with no forms, which is "take", where no medicine is known yet. A hard-coded verb is refused, since only doseVerb knows which verb each form takes. A key built from a template needs the verb when every key it can name has a _use variant. Every sentence with a _use variant has one for each verb, in every language, or that form would fall back to take.';

type Wording = Readonly<Record<string, string>>;

export async function productWording(root: string) {
  const apps = join(root, "apps");
  const products = readdirSync(apps).filter(
    (product) => !product.startsWith(".") && existsSync(join(apps, product, "i18n/src/locales")),
  );
  return Promise.all(
    products.map(async (product) => {
      const locales = join(apps, product, "i18n/src/locales");
      const wording = Object.fromEntries(
        await Promise.all(
          readdirSync(locales).map(async (locale) => {
            const url = pathToFileURL(join(locales, locale, "translation.ts")).href;
            const module: { default: Wording } = await import(url);
            return [locale, module.default] as const;
          }),
        ),
      );
      return { product, wording };
    }),
  );
}

export function keysWithVerb(english: Wording) {
  return new Set(
    Object.keys(english).flatMap((key) => (key.endsWith("_use") ? [key.slice(0, -4)] : [])),
  );
}

export function missingVerbs(wording: Wording) {
  const bases = keysWithVerb(wording);
  const verbs = new Set(
    Object.keys(wording).flatMap((key) => {
      const cut = key.lastIndexOf("_");
      return cut > 0 && bases.has(key.slice(0, cut)) ? [key.slice(cut + 1)] : [];
    }),
  );
  return [...bases].flatMap((base) =>
    [...verbs].flatMap((verb) =>
      Object.hasOwn(wording, `${base}_${verb}`) ? [] : [`${base}_${verb}`],
    ),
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

function firstArgument(text: string) {
  let depth = 0;
  let quote: string | null = null;
  for (let at = 0; at < text.length; at += 1) {
    const char = text[at];
    if (quote !== null) {
      if (char === "\\") at += 1;
      else if (char === quote) quote = null;
    } else if (char === '"' || char === "'" || char === "`") quote = char;
    else if (char === "(" || char === "{" || char === "[") depth += 1;
    else if (char === ")" || char === "}" || char === "]") depth -= 1;
    else if (char === "," && depth === 0)
      return { key: text.slice(0, at), options: text.slice(at) };
  }
  return { key: text, options: "" };
}

function keysNamed(argument: string, keys: ReadonlySet<string>, allKeys: ReadonlySet<string>) {
  const literals = [...argument.matchAll(/"([^"]+)"/g)].flatMap(([, key]) =>
    key !== undefined && keys.has(key) ? [key] : [],
  );
  const templates = [...argument.matchAll(/`([^`]+)`/g)].flatMap(([, template]) => {
    if (template === undefined || !template.includes("${")) return [];
    const pattern = new RegExp(
      `^${template
        .split(/\$\{[^}]*\}/)
        .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
        .join(".+")}$`,
    );
    const matched = [...allKeys].filter((key) => pattern.test(key));
    return matched.length > 0 && matched.every((key) => keys.has(key)) ? matched : [];
  });
  return [...literals, ...templates];
}

const passesVerb = /\bcontext\s*(?::\s*[^\s"'`]|[,}\n])/;
const literalVerb = /\bcontext\s*:\s*["'`]/;

export function callsWithoutVerb(
  path: string,
  source: string,
  keys: ReadonlySet<string>,
  allKeys: ReadonlySet<string> = keys,
) {
  return [...source.matchAll(/\bt\(/g)].flatMap((found) => {
    const { key, options } = firstArgument(callArguments(source, found.index + found[0].length));
    const named = keysNamed(key, keys, allKeys);
    if (named.length === 0) return [];
    if (passesVerb.test(options) && !literalVerb.test(options)) return [];
    const line = source.slice(0, found.index).split("\n").length;
    return [`${path}:${line} ${named.join(", ")}`];
  });
}

export async function doseVerbProblems(root: string) {
  const files = trackedFiles(root);
  const products = await productWording(root);
  return products.flatMap(({ product, wording }) => {
    const english = wording.en ?? {};
    const keys = keysWithVerb(english);
    if (keys.size === 0) return [];
    const allKeys = new Set(Object.keys(english));
    const missing = Object.entries(wording).flatMap(([locale, words]) =>
      missingVerbs(words).map((key) => `apps/${product}/i18n ${locale} has no ${key}`),
    );
    return [
      ...missing,
      ...files
        .filter((path) => path.startsWith(`apps/${product}/`) && !path.includes("/i18n/"))
        .flatMap((path) =>
          callsWithoutVerb(path, readFileSync(join(root, path), "utf8"), keys, allKeys),
        ),
    ];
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
