import type { LocalCapshugClient } from "@capshug/client/local";
import { routerNavigations } from "@quintal/mobile-testing/expo-router";
import { translator } from "@capshug/i18n";
import { Linking, Share } from "react-native";
import { describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import AccountRoute from "../../app/account/index.tsx";
import { useTestScreen } from "../../testing/screen.tsx";

async function archive(client: LocalCapshugClient, name: string) {
  const made = await client.createMedicine({
    id: client.newId(),
    name,
    form: "pill",
    schedules: [{ id: client.newId(), kind: "as_needed", startsOn: "2026-12-04" }],
  });
  return client.archiveMedicine(made.id);
}

describe("Capshug's account route", () => {
  const { show } = useTestScreen();

  test("SUB-9: shows when the plan renews, and Manage subscription opens the store", async () => {
    const openURL = vi.spyOn(Linking, "openURL");
    const { client } = await show(<AccountRoute />, {
      subscribedUntil: "2027-01-04T15:00:00.000Z",
    });
    await expect.element(page.getByText("Your subscription renews on Jan 4, 2027.")).toBeVisible();
    await page.getByRole("button", { name: "Manage subscription" }).click();
    expect(openURL).toHaveBeenCalledWith("https://apps.apple.com/account/subscriptions");
    await page.getByRole("button", { name: "Delete account" }).click();
    const asked = page.getByRole("alertdialog", { name: "Delete your account?" });
    await expect
      .element(asked.getByRole("paragraph"))
      .toHaveTextContent(
        "Capshug deletes you@example.com and every medicine, dose and refill in it. This can't be undone. Your subscription keeps renewing until you cancel it.",
      );
    await asked.getByRole("button", { name: "Manage subscription" }).click();
    expect(openURL).toHaveBeenCalledTimes(2);
    expect(await client.session()).not.toBeNull();
    openURL.mockRestore();
  });

  test("SUB-5: an old Pro purchase reads as a subscription with no end date, in Portuguese", async () => {
    await show(<AccountRoute />, { locale: "pt-BR" });
    await expect
      .element(page.getByText("Sua assinatura não tem data para terminar."))
      .toBeVisible();
  });

  test("a lapsed account deletes after saying what goes with it, and offers nothing to manage", async () => {
    const { client } = await show(<AccountRoute />, { subscribed: false });
    await expect.element(page.getByText("You don't have a subscription.")).toBeVisible();
    await expect
      .element(page.getByRole("button", { name: "Manage subscription" }))
      .not.toBeInTheDocument();
    await expect.element(page.getByText("you@example.com", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Delete account" }).click();
    const asked = page.getByRole("alertdialog", { name: "Delete your account?" });
    await expect
      .element(asked.getByRole("paragraph"))
      .toHaveTextContent(
        "Capshug deletes you@example.com and every medicine, dose and refill in it. This can't be undone.",
      );
    expect(
      asked
        .getByRole("button")
        .elements()
        .map((button) => button.textContent),
    ).toEqual(["Cancel", "Delete account"]);
    await asked.getByRole("button", { name: "Delete account" }).click();
    await expect.poll(() => client.session()).toBeNull();
  });

  test("signs out in Portuguese after asking", async () => {
    const { client } = await show(<AccountRoute />, { locale: "pt-BR" });
    await page.getByRole("button", { name: "Sair", exact: true }).click();
    const asked = page.getByRole("alertdialog", { name: "Sair de you@example.com?" });
    await expect
      .element(asked.getByRole("paragraph"))
      .toHaveTextContent("Seus remédios continuam na sua conta.");
    await asked.getByRole("button", { name: "Sair" }).click();
    await expect.poll(() => client.session()).toBeNull();
  });

  test("LIF-4: opens Archived medicines and counts what's in it", async () => {
    await show(<AccountRoute />, {
      before: async (client) => {
        await archive(client, "Losartana");
        await archive(client, "Aspirina");
      },
    });
    const archived = page.getByRole("button", { name: "Archived medicines", exact: true });
    await expect.element(archived).toHaveAttribute("aria-valuetext", "2");
    await archived.click();
    expect(routerNavigations()).toEqual(["/account/archived"]);
  });

  test("opens Verificação em duas etapas inside Account", async () => {
    await show(<AccountRoute />, { locale: "pt-BR" });
    await page.getByRole("button", { name: "Verificação em duas etapas", exact: true }).click();
    expect(routerNavigations()).toEqual(["/account/two-step"]);
  });

  test("opens Remédios arquivados without a count when nothing is archived", async () => {
    await show(<AccountRoute />, { locale: "pt-BR" });
    const archived = page.getByRole("button", { name: "Remédios arquivados", exact: true });
    await expect.element(archived).not.toHaveAttribute("aria-valuetext");
    await archived.click();
    expect(routerNavigations()).toEqual(["/account/archived"]);
  });

  test("SET-5: Rate Capshug opens the App Store's review page, and Avaliar o Capshug does in Portuguese", async () => {
    const openURL = vi.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    await show(<AccountRoute />);
    await page.getByRole("button", { name: "Rate Capshug", exact: true }).click();
    await show(<AccountRoute />, { locale: "pt-BR" });
    await page.getByRole("button", { name: "Avaliar o Capshug", exact: true }).click();
    expect(openURL.mock.calls).toEqual([
      ["https://apps.apple.com/app/id1580757092?action=write-review"],
      ["https://apps.apple.com/app/id1580757092?action=write-review"],
    ]);
    openURL.mockRestore();
  });

  test.each(["en", "pt-BR"] as const)(
    "SET-5 and SET-6: each help and privacy row opens its target (%s)",
    async (locale) => {
      const t = translator(locale);
      const openURL = vi.spyOn(Linking, "openURL").mockResolvedValue(undefined);
      const share = vi.spyOn(Share, "share");
      const { notifications } = await show(<AccountRoute />, { locale });
      const row = (name: string) => page.getByRole("button", { name, exact: true });
      await expect.element(page.getByRole("heading", { name: t("account.help") })).toBeVisible();
      await expect.element(page.getByRole("heading", { name: t("account.privacy") })).toBeVisible();

      await row(t("account.contactSupport")).click();
      expect(openURL).toHaveBeenLastCalledWith("mailto:support@capshug.fabiofiorita.com");
      await row(t("account.share")).click();
      expect(share).toHaveBeenCalledWith({
        message: t("account.shareMessage", { url: "https://apps.apple.com/app/id1580757092" }),
      });
      expect(share.mock.calls[0]?.[0].message).toContain("https://apps.apple.com/app/id1580757092");
      await row(t("account.systemSettings")).click();
      expect(notifications.settingsOpened()).toBe(1);
      await row(t("privacy.title")).click();
      await row(t("terms.title")).click();
      expect(routerNavigations()).toEqual(["/account/privacy", "/account/terms"]);

      openURL.mockRestore();
      share.mockRestore();
    },
  );
});
