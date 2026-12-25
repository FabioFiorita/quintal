import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { trackedFiles } from "./privacy-guards.ts";
import { lineAt, parsed, walk, type Node } from "./syntax.ts";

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

function keysNamed(argument: Node, keys: ReadonlySet<string>, allKeys: ReadonlySet<string>) {
  const named: string[] = [];
  walk(argument, (node) => {
    if (node.type === "Literal" && typeof node.value === "string" && keys.has(node.value))
      named.push(node.value);
    if (node.type !== "TemplateLiteral" || node.expressions.length === 0) return;
    const parts = node.quasis.map(({ value }) => value.raw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    const pattern = new RegExp(`^${parts.join(".+")}$`);
    const matched = [...allKeys].filter((key) => pattern.test(key));
    if (matched.every((key) => keys.has(key))) named.push(...matched);
  });
  return named;
}

function passesVerb(options: Node | undefined) {
  let passes = false;
  if (options)
    walk(options, (node) => {
      if (node.type !== "Property" || node.key.type !== "Identifier") return;
      if (node.key.name !== "context") return;
      passes = node.value.type !== "Literal" && node.value.type !== "TemplateLiteral";
    });
  return passes;
}

export function callsWithoutVerb(
  path: string,
  source: string,
  keys: ReadonlySet<string>,
  allKeys: ReadonlySet<string> = keys,
) {
  const file = parsed(path, source);
  const problems: string[] = [];
  walk(file.program, (node) => {
    if (node.type !== "CallExpression") return;
    if (node.callee.type !== "Identifier" || node.callee.name !== "t") return;
    const [key, options] = node.arguments;
    const named = key ? keysNamed(key, keys, allKeys) : [];
    if (named.length > 0 && !passesVerb(options))
      problems.push(`${path}:${lineAt(file, node.start)} ${named.join(", ")}`);
  });
  return problems;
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
        .filter(
          (path) =>
            path.startsWith(`apps/${product}/`) && /\.tsx?$/.test(path) && !path.includes("/i18n/"),
        )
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
