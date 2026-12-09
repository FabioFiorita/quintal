import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const actionKey = /\.(save|delete|add|create|submit)$/;

export const actionLabelMessage =
  "A button's label is the action alone (Save, Delete, Add), since the screen already names what it acts on; the owner asked for this in both products. Shorten the label in every language, or add the key to longerActions in tooling/checks/action-labels.ts with the reason it needs more words. A name only screen readers hear, for an icon button, may name the thing; list its key there with that reason.";

type Wording = Readonly<Record<string, string>>;

export const longerActions: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  capshug: {
    "medicines.add": "Opens Add medicine from Today and Medicines, so it names what it adds.",
    "refill.save": "Says where the refill goes: into the stock.",
    "tookIt.save": "Carries the time the dose is recorded at.",
    "forgot.submit": "Says what happens next: an email with a link.",
    "signIn.submit": "Sign in is the action's own name.",
    "signUp.submit": "Create account is the action's own name.",
    "twoStep.add": "An instruction paragraph, not a button.",
    "displayName.add":
      "Screen-reader name for the Your name row in Sign-in and security while the account has no name.",
  },
  tastik: {
    "forgot.submit": "Says what happens next: an email with a link.",
    "signIn.submit": "Sign in is the action's own name.",
    "signUp.submit": "Create account is the action's own name.",
    "twoStep.add": "An instruction paragraph, not a button.",
    "list.delete":
      "The list menu also offers Delete completed, so it says which one deletes the list.",
    "editItem.create": "Screen-reader name for the add button beside the new item's field.",
    "displayName.add":
      "Screen-reader name for the Your name row in Sign-in and security while the account has no name.",
    "tags.add": "Screen-reader name for the tick button beside the New tag field.",
    "attachments.add":
      "Screen-reader name for the + button beside Files, and the title of the sheet it opens.",
    "attachments.delete": "Screen-reader name for each file's remove button, naming the file.",
    "onboarding.starterList.save":
      "The first run's step button: the agreed first-run words, saying the list is now the person's.",
    "onboarding.starterList.add":
      "Sits below the starter list's items with no field beside it, in the agreed first-run words.",
  },
};

export function actionsThatRepeatTheScreen(
  locales: Readonly<Record<string, Wording>>,
  longer: Readonly<Record<string, string>>,
) {
  return Object.entries(locales).flatMap(([locale, wording]) =>
    Object.entries(wording)
      .filter(([key, text]) => actionKey.test(key) && !(key in longer) && /\s/.test(text))
      .map(([key, text]) => `${locale} ${key}: "${text}"`),
  );
}

export function staleLongerActions(english: Wording, longer: Readonly<Record<string, string>>) {
  return Object.keys(longer).filter((key) => !(key in english));
}

export async function productWording(root: string) {
  const apps = join(root, "apps");
  // Lint specs write throwaway products under apps/.lint-snippet-*; a hidden folder is never a product.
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

export function actionLabelProblems(
  products: readonly { product: string; wording: Readonly<Record<string, Wording>> }[],
) {
  return products.flatMap(({ product, wording }) => {
    const longer = longerActions[product] ?? {};
    return [
      ...actionsThatRepeatTheScreen(wording, longer).map((found) => `${product} ${found}`),
      ...staleLongerActions(wording.en ?? {}, longer).map(
        (key) => `${product} ${key}: listed in longerActions but no longer in its wording`,
      ),
    ];
  });
}

if (import.meta.main) {
  const problems = actionLabelProblems(
    await productWording(fileURLToPath(new URL("../../", import.meta.url))),
  );
  for (const problem of problems) console.error(problem);
  if (problems.length > 0) {
    console.error(actionLabelMessage);
    process.exitCode = 1;
  }
}
