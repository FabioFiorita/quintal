import { forgetRouterNavigations, routerNavigations } from "@quintal/mobile-testing/expo-router";
import { beforeEach, describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { useTestScreen } from "../../testing/screen.tsx";
import { SearchScreen } from "./screen.tsx";

const wording = {
  en: { field: "Search lists, items and tags", none: "Nothing matches “zebra”.", cancel: "Cancel" },
  "pt-BR": {
    field: "Buscar listas, itens e etiquetas",
    none: "Nada corresponde a “zebra”.",
    cancel: "Cancelar",
  },
} as const;

describe("searching on the phone", () => {
  const { show } = useTestScreen();
  beforeEach(() => forgetRouterNavigations());

  test.each(["en", "pt-BR"] as const)(
    "in %s, finds an item, says when nothing matches, and Cancel goes back",
    async (locale) => {
      const words = wording[locale];
      await show(<SearchScreen />, {
        locale,
        lists: [{ name: "Trip", kind: "simple", items: [{ name: "Passport" }] }],
      });
      const field = page.getByPlaceholder(words.field);
      await field.fill("passp");
      await page.getByRole("button", { name: /Passport/ }).click();
      expect(routerNavigations().at(-1)).toMatch(/^\/lists\/[^/]+\/items\/[^/]+$/);
      await field.fill("zebra");
      await expect.element(page.getByText(words.none)).toBeVisible();
      await page.getByRole("button", { name: words.cancel }).click();
      expect(routerNavigations().at(-1)).toBe("/");
    },
  );
});
