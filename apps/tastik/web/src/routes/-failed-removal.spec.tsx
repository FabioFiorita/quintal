import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { useTestApp } from "../testing.tsx";

describe.each([
  { locale: "en", more: "More for", remove: "Delete list", confirm: "Delete", close: "Close" },
  {
    locale: "pt-BR",
    more: "Mais opções para",
    remove: "Apagar lista",
    confirm: "Apagar",
    close: "Fechar",
  },
] as const)("a list that can't be deleted, in $locale", (words) => {
  const { open } = useTestApp(390);
  const failure = { en: "That didn't save. Try again.", "pt-BR": "Não foi salvo. Tente de novo." };

  test("leaves at once, then comes back and says why", async () => {
    const client = open("/", {
      locale: words.locale,
      lists: [{ name: "Old list", kind: "simple" }],
    });
    const answer = Promise.withResolvers<void>();
    client.deleteList = async () => {
      await answer.promise;
      throw new TypeError("Something broke");
    };
    const row = page.getByRole("link", { name: "Old list", exact: true });
    await expect.element(row).toBeVisible();
    await page.getByRole("button", { name: `${words.more} Old list` }).click();
    await page.getByRole("menuitem", { name: words.remove }).click();
    await page.getByRole("button", { name: words.confirm, exact: true }).click();
    await expect.element(row).not.toBeInTheDocument();

    answer.resolve();
    const notice = page.getByRole("alertdialog", { name: failure[words.locale] });
    await expect.element(notice).toBeVisible();
    await notice.getByRole("button", { name: words.close }).click();
    await expect.element(notice).not.toBeInTheDocument();
    await expect.element(row).toBeVisible();
  });
});
