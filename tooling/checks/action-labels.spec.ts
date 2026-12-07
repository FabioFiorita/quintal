import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";
import { actionLabelProblems, productWording } from "./action-labels.ts";

const root = fileURLToPath(new URL("../../", import.meta.url));

test("every product's action buttons name the action alone", async () => {
  expect(actionLabelProblems(await productWording(root))).toEqual([]);
});

test("a label that repeats its screen's noun is caught, in either language", async () => {
  const products = await productWording(root);
  const planted = products.map(({ product, wording }) =>
    product === "tastik"
      ? {
          product,
          wording: {
            ...wording,
            en: { ...wording.en, "tags.delete": "Delete tag" },
            "pt-BR": { ...wording["pt-BR"], "editItem.save": "Salvar item" },
          },
        }
      : { product, wording },
  );
  expect(actionLabelProblems(planted)).toEqual([
    'tastik en tags.delete: "Delete tag"',
    'tastik pt-BR editItem.save: "Salvar item"',
  ]);
});

test("a key kept for a longer label that no longer exists is caught", () => {
  expect(
    actionLabelProblems([{ product: "capshug", wording: { en: { "medicines.save": "Save" } } }]),
  ).toContain("capshug medicines.add: listed in longerActions but no longer in its wording");
});
