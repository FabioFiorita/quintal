import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { productWording } from "./dose-verb.ts";

const whereToPut =
  "Put each one in src/locales of the package whose screen shows it (packages/auth, subscriptions, landing, onboarding, import, ai, apple or ui), where the app's name is an option, and remove it from the apps. A key every app must have but words its own way stays in the apps.";

interface ProductWords {
  product: string;
  typed: readonly string[];
  wording: Readonly<Record<string, Readonly<Record<string, string>>>>;
}

const withoutName = (text: string | undefined, product: string) =>
  text?.replaceAll(new RegExp(product, "gi"), "{{name}}");

/** The keys an app types although another app shows the same words in every language. */
export function wordsTypedAgain(products: readonly ProductWords[]) {
  return products.flatMap(({ product, typed, wording }) =>
    typed.flatMap((key) => {
      const same = products.filter(
        (other) =>
          other.product !== product &&
          Object.keys(wording).every(
            (locale) =>
              withoutName(wording[locale]?.[key], product) ===
              withoutName(other.wording[locale]?.[key], other.product),
          ),
      );
      return same.map((other) => `apps/${product}/i18n: ${key} says the same in ${other.product}.`);
    }),
  );
}

function typedKeys(root: string, product: string) {
  const path = join(root, "apps", product, "i18n/src/locales/en/translation.ts");
  return [...readFileSync(path, "utf8").matchAll(/^ {2}"([^"]+)":/gm)].map(([, key]) => key!);
}

if (import.meta.main) {
  const root = fileURLToPath(new URL("../../", import.meta.url));
  const products = await productWording(root);
  const problems = wordsTypedAgain(
    products.map(({ product, wording }) => ({ product, wording, typed: typedKeys(root, product) })),
  );
  for (const problem of problems) console.error(problem);
  if (problems.length > 0) {
    console.error(whereToPut);
    process.exitCode = 1;
  }
}
