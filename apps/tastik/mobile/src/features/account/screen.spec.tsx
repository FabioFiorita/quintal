import { Linking } from "react-native";
import { describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import AccountRoute from "../../app/account.tsx";
import { useTestScreen } from "../../testing/screen.tsx";

describe("Tastik's account route", () => {
  const { show } = useTestScreen();

  test("offers Manage subscription and warns that an App Store subscription keeps renewing", async () => {
    const openURL = vi.spyOn(Linking, "openURL");
    const { client } = await show(<AccountRoute />, { subscribedThrough: "app_store" });
    await page.getByRole("button", { name: "Delete account" }).click();
    const asked = page.getByRole("alertdialog", { name: "Delete your account?" });
    await expect
      .element(asked.getByRole("paragraph"))
      .toHaveTextContent(
        "Tastik deletes you@example.com and every list in it. This can't be undone. Your subscription keeps renewing until you cancel it.",
      );
    await asked.getByRole("button", { name: "Manage subscription" }).click();
    expect(openURL).toHaveBeenCalledWith("https://apps.apple.com/account/subscriptions");
    expect(await client.session()).not.toBeNull();
    await page.getByRole("button", { name: "Manage subscription" }).click();
    expect(openURL).toHaveBeenCalledTimes(2);
  });

  test("says deleting cancels a web subscription, without offering to manage it first", async () => {
    await show(<AccountRoute />, { subscribedThrough: "web", locale: "pt-BR" });
    await page.getByRole("button", { name: "Apagar conta" }).click();
    const asked = page.getByRole("alertdialog", { name: "Apagar sua conta?" });
    await expect
      .element(asked.getByRole("paragraph"))
      .toHaveTextContent(
        "O Tastik apaga a conta you@example.com e todas as listas dela. Não dá para desfazer. Apagar a conta também cancela sua assinatura.",
      );
    expect(
      asked
        .getByRole("button")
        .elements()
        .map((button) => button.textContent),
    ).toEqual(["Cancelar", "Apagar conta"]);
  });
});
