import { translator } from "@tastik/i18n";
import { describe, expect, test } from "vitest";
import { starterListWords } from "./copy.ts";
import { starterList } from "./flow.ts";
import {
  draftFromAnswers,
  draftFromSaved,
  draftToSave,
  fitsAnswers,
  itemAdded,
  itemRemoved,
  itemRenamed,
  renamed,
} from "./starter-list-draft.ts";

const id = "00000000-0000-4000-8000-0000000000b1";
const groceries = starterList({ lists_most: ["groceries"], shares_with: ["household"] });

function draftIn(locale: "en" | "pt-BR") {
  return draftFromAnswers(groceries, starterListWords(translator(locale)), id);
}

describe("the starter list the person edits", () => {
  test("starts as the list the answers picked, in the person's language, with its counts", () => {
    for (const [locale, name, items] of [
      ["en", "Groceries", ["Milk", "Bread", "Apples", "Coffee"]],
      ["pt-BR", "Mercado", ["Leite", "Pão", "Maçãs", "Café"]],
    ] as const) {
      expect(draftToSave(draftIn(locale))).toEqual({
        id,
        name,
        kind: "stepper",
        icon: "cart",
        color: "green",
        items: [
          { name: items[0], count: 2 },
          { name: items[1], count: 1 },
          { name: items[2], count: 6 },
          { name: items[3], count: 1 },
        ],
      });
    }
  });

  test("renaming, removing and adding change what is saved, trimmed, leaving out empty rows", () => {
    let draft = renamed(draftIn("en"), "  Weekly shop ");
    draft = itemRenamed(draft, "milk", "Oat milk ");
    draft = itemRemoved(draft, "bread");
    draft = itemAdded(draft);
    draft = itemAdded(draft);
    const [, , , , first] = draft.items;
    draft = itemRenamed(draft, first!.key, " Eggs");
    expect(draftToSave(draft)).toMatchObject({
      name: "Weekly shop",
      items: [
        { name: "Oat milk", count: 2 },
        { name: "Apples", count: 6 },
        { name: "Coffee", count: 1 },
        { name: "Eggs" },
      ],
    });
  });

  test("a list without a name, or with a name longer than the account takes, isn't saved", () => {
    expect(draftToSave(renamed(draftIn("en"), "   "))).toBeUndefined();
    expect(draftToSave(renamed(draftIn("en"), "x".repeat(121)))).toBeUndefined();
    expect(draftToSave(itemRenamed(draftIn("en"), "milk", "x".repeat(121)))).toBeUndefined();
  });

  test("a saved list comes back as it was edited, and only while the first list answer is the same", () => {
    const saved = draftToSave(itemRemoved(draftIn("en"), "bread"))!;
    expect(draftToSave(draftFromSaved(saved))).toEqual(saved);
    expect(fitsAnswers(saved, groceries)).toBe(true);
    const packing = starterList({ lists_most: ["packing"], shares_with: ["household"] });
    expect(fitsAnswers(saved, packing)).toBe(false);
    const counts = starterList({ lists_most: ["counts"], shares_with: ["household"] });
    expect(counts.kind).toBe(groceries.kind);
    expect(fitsAnswers(saved, counts)).toBe(false);
  });
});
