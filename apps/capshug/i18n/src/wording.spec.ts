import { describe, expect, test } from "vitest";
import en from "./locales/en/translation.ts";
import ptBR from "./locales/pt-BR/translation.ts";

const actionKey = /\.(save|delete|add|create|submit)$/;

const longerActions: Readonly<Record<string, string>> = {
  "medicines.add": "Opens Add medicine from Today and Medicines, so it names what it adds.",
  "refill.save": "Says where the refill goes: into the stock.",
  "tookIt.save": "Carries the time the dose is recorded at.",
  "forgot.submit": "Says what happens next: an email with a link.",
  "signIn.submit": "Sign in is the action's own name.",
  "signUp.submit": "Create account is the action's own name.",
  "twoStep.add": "An instruction paragraph, not a button.",
};

type Wording = Readonly<Record<string, string>>;

function actionsThatRepeatTheScreen(locales: Readonly<Record<string, Wording>>) {
  return Object.entries(locales).flatMap(([locale, wording]) =>
    Object.entries(wording)
      .filter(([key, text]) => actionKey.test(key) && !(key in longerActions) && /\s/.test(text))
      .map(([key, text]) => `${locale} ${key}: "${text}"`),
  );
}

describe("action buttons", () => {
  test("are one word, since the screen title already names what they act on", () => {
    expect(
      actionsThatRepeatTheScreen({ en, "pt-BR": ptBR }),
      "Shorten the label to the action alone (Save, Delete, Add), or add the key to longerActions with the reason it needs more words.",
    ).toEqual([]);
  });

  test("a label that repeats its screen's noun is caught", () => {
    expect(actionsThatRepeatTheScreen({ en: { ...en, "editDose.save": "Save dose" } })).toEqual([
      'en editDose.save: "Save dose"',
    ]);
  });

  test("every longer action still exists, so the list can't go stale", () => {
    expect(Object.keys(longerActions).filter((key) => !(key in en))).toEqual([]);
  });
});
