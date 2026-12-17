import { localIdToken, localPassword } from "@quintal/auth/client/local";
import type { LocalCapshugClient } from "@capshug/client/local";
import { forgetRouterNavigations, routerNavigations } from "@quintal/mobile-testing/expo-router";
import { translator } from "@capshug/i18n";
import { Linking, Share } from "react-native";
import { describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import HelpRoute from "../../app/account/help.tsx";
import AccountRoute from "../../app/account/index.tsx";
import NameRoute from "../../app/account/name.tsx";
import RemindersRoute from "../../app/account/reminders.tsx";
import SecurityRoute from "../../app/account/security.tsx";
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

describe("Capshug's Settings", () => {
  const { show } = useTestScreen();

  test.each([
    {
      locale: "en",
      provider: "google",
      label: "Connect Google",
      message:
        "This Google account is linked to another Capshug account. Keep using your current sign-in method here.",
    },
    {
      locale: "pt-BR",
      provider: "apple",
      label: "Conectar Apple",
      message:
        "Esta Conta Apple já está vinculada a outra conta do Capshug. Continue entrando nesta conta como antes.",
    },
  ] as const)(
    "keeps both accounts safe when $provider is already linked",
    async ({ locale, provider, label, message }) => {
      const identity = { subject: "existing", email: "other@example.com" };
      await show(<SecurityRoute />, {
        locale,
        nativeSignIn: { identities: { [provider]: identity } },
        before: async (local) => {
          await local.signOut();
          await local.signInWithIdToken({ provider, idToken: localIdToken(provider, identity) });
          await local.signOut();
          await local.signIn({ email: "you@example.com", password: localPassword });
        },
      });
      await page.getByRole("button", { name: label, exact: true }).click();
      await expect.element(page.getByText(message)).toBeVisible();
    },
  );

  test("SUB-9: shows when the plan renews, and Manage subscription opens the store", async () => {
    const openURL = vi.spyOn(Linking, "openURL");
    await show(<AccountRoute />, { subscribedUntil: "2027-01-04T15:00:00.000Z" });
    await expect.element(page.getByText("Your subscription renews on Jan 4, 2027.")).toBeVisible();
    await page.getByRole("button", { name: "Manage subscription" }).click();
    expect(openURL).toHaveBeenCalledWith("https://apps.apple.com/account/subscriptions");
    await show(<SecurityRoute />, { subscribedUntil: "2027-01-04T15:00:00.000Z" });
    await page.getByRole("button", { name: "Delete account" }).click();
    const asked = page.getByRole("alertdialog", { name: "Delete your account?" });
    await expect
      .element(asked.getByRole("paragraph"))
      .toHaveTextContent(
        "Capshug deletes you@example.com and every medicine, dose and refill in it. This can't be undone. Your subscription keeps renewing until you cancel it.",
      );
    await asked.getByRole("button", { name: "Manage subscription" }).click();
    expect(openURL).toHaveBeenCalledTimes(2);
    openURL.mockRestore();
  });

  test.each([
    {
      locale: "en",
      options: { subscribedPlan: "yearly", inFreeTrial: true },
      plan: "Yearly plan",
      date: "Your free week ends on Jan 4, 2027, and your plan starts then.",
    },
    {
      locale: "en",
      options: { subscribedPlan: "yearly" },
      plan: "Yearly plan",
      date: "Your subscription renews on Jan 4, 2027.",
    },
    {
      locale: "en",
      options: { subscribedPlan: "monthly" },
      plan: "Monthly plan",
      date: "Your subscription renews on Jan 4, 2027.",
    },
    {
      locale: "pt-BR",
      options: { subscribedPlan: "yearly", inFreeTrial: true },
      plan: "Plano anual",
      date: "Sua semana grátis termina em 4 de jan. de 2027, e seu plano começa nesse dia.",
    },
    {
      locale: "pt-BR",
      options: { subscribedPlan: "monthly" },
      plan: "Plano mensal",
      date: "Sua assinatura renova em 4 de jan. de 2027.",
    },
  ] as const)("SET-1: shows $plan and $date ($locale)", async ({ locale, options, plan, date }) => {
    await show(<AccountRoute />, {
      locale,
      subscribedUntil: "2027-01-04T15:00:00.000Z",
      ...options,
    });
    await expect.element(page.getByText(plan, { exact: true })).toBeVisible();
    await expect.element(page.getByText(date, { exact: true })).toBeVisible();
  });

  test.each([
    {
      locale: "en",
      subscribe: "Subscribe or restore purchases",
      none: "You don't have a subscription.",
    },
    {
      locale: "pt-BR",
      subscribe: "Assinar ou restaurar compras",
      none: "Você não tem uma assinatura.",
    },
  ] as const)(
    "a lapsed account offers Subscribe, which opens the paywall ($locale)",
    async ({ locale, subscribe, none }) => {
      await show(<AccountRoute />, { subscribed: false, locale });
      const row = page.getByRole("button", { name: subscribe, exact: true });
      await expect.element(row.getByText(none)).toBeVisible();
      await row.click();
      expect(routerNavigations()).toEqual(["/subscribe"]);
    },
  );

  test("SUB-5: an old Pro purchase reads as a subscription with no end date, in Portuguese", async () => {
    await show(<AccountRoute />, { locale: "pt-BR" });
    await expect
      .element(page.getByText("Sua assinatura não tem data para terminar."))
      .toBeVisible();
  });

  test("ACC-6: a lapsed account deletes after confirming twice, and offers nothing to manage", async () => {
    const { client } = await show(<SecurityRoute />, { subscribed: false });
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
    await expect
      .element(page.getByRole("heading", { name: "Delete everything for good?" }))
      .toBeVisible();
    await expect
      .element(
        page.getByText(
          "Your medicines, every dose you marked and every refill in you@example.com will be gone. Capshug can't bring them back.",
        ),
      )
      .toBeVisible();
    expect(await client.session()).not.toBeNull();
    await page.getByRole("button", { name: "Delete for good" }).click();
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

  test("opens Verificação em duas etapas inside Acesso e segurança", async () => {
    await show(<SecurityRoute />, { locale: "pt-BR" });
    await page.getByRole("button", { name: "Verificação em duas etapas", exact: true }).click();
    expect(routerNavigations()).toEqual(["/account/two-step"]);
  });

  test.each([
    { permission: "undetermined", value: "Ainda não ativados" },
    { permission: "granted", value: "Ativados" },
    { permission: "denied", value: "Desativados" },
  ] as const)("Lembretes reads $value, agreeing with lembretes", async ({ permission, value }) => {
    await show(<AccountRoute />, { locale: "pt-BR", notifications: { permission } });
    await expect
      .element(page.getByRole("button", { name: "Lembretes", exact: true }))
      .toHaveAttribute("aria-valuetext", value);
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
    await show(<HelpRoute />);
    await page.getByRole("button", { name: "Rate Capshug", exact: true }).click();
    await show(<HelpRoute />, { locale: "pt-BR" });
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
      await show(<AccountRoute />, { locale });
      const row = (name: string) => page.getByRole("button", { name, exact: true });
      await row(t("settings.help")).click();
      expect(routerNavigations()).toEqual(["/account/help"]);
      forgetRouterNavigations();
      const { notifications } = await show(<HelpRoute />, { locale });

      await row(t("help.support")).click();
      expect(openURL).toHaveBeenLastCalledWith("mailto:support@capshug.fabiofiorita.com");
      await row(t("help.share")).click();
      expect(share).toHaveBeenCalledWith({
        message: t("help.shareMessage", { url: "https://apps.apple.com/app/id1580757092" }),
      });
      expect(share.mock.calls[0]?.[0].message).toContain("https://apps.apple.com/app/id1580757092");
      await row(t("help.systemSettings")).click();
      expect(notifications.settingsOpened()).toBe(1);
      await row(t("help.privacy")).click();
      await row(t("help.terms")).click();
      expect(routerNavigations()).toEqual(["/account/privacy", "/account/terms"]);

      openURL.mockRestore();
      share.mockRestore();
    },
  );

  test("SET-7: the top of Settings shows the person and each group, with Sign out and no Delete account", async () => {
    await show(<AccountRoute />, { locale: "en" });
    const person = page.getByRole("button", { name: "you@example.com", exact: true });
    await expect.element(person).toBeVisible();
    for (const name of ["Reminders", "Archived medicines", "Help", "Sign out"]) {
      await expect.element(page.getByRole("button", { name, exact: true })).toBeVisible();
    }
    await expect.element(page.getByRole("heading", { name: "Preferences" })).toBeVisible();
    await expect
      .element(page.getByRole("switch", { name: "AI features", exact: true }))
      .toBeVisible();
    expect(page.getByRole("button", { name: "Delete account" }).elements()).toEqual([]);
    expect(page.getByRole("button", { name: "Two-step sign-in" }).elements()).toEqual([]);
    await person.click();
    expect(routerNavigations()).toEqual(["/account/security"]);
  });

  test("SET-7: Sign-in and security holds the name, the ways to sign in, two-step and Delete account", async () => {
    await show(<SecurityRoute />);
    for (const name of ["Add your name", "Connect Google", "Two-step sign-in", "Delete account"]) {
      await expect.element(page.getByRole("button", { name, exact: true })).toBeVisible();
    }
    await expect.element(page.getByText("Ways to sign in")).toBeVisible();
    await page.getByRole("button", { name: "Add your name", exact: true }).click();
    expect(routerNavigations()).toEqual(["/account/name"]);
  });

  test("Capshug keeps the person's name, and Settings shows it with the email", async () => {
    const { client } = await show(
      <>
        <NameRoute />
        <AccountRoute />
      </>,
    );
    await page.getByRole("textbox", { name: "Name" }).fill("Ana Souza");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect.poll(() => routerNavigations()).toEqual(["back"]);
    expect((await client.session())?.account.name).toBe("Ana Souza");
    const person = page.getByRole("button", { name: "Ana Souza", exact: true });
    await expect.element(person.getByText("you@example.com")).toBeVisible();
  });

  test("SET-2: Reminders says whether notifications are on, and its view asks or opens system settings", async () => {
    await show(<AccountRoute />, { notifications: { permission: "denied" } });
    const reminders = page.getByRole("button", { name: "Reminders", exact: true });
    await expect.element(reminders).toHaveAttribute("aria-valuetext", "Off");
    await reminders.click();
    expect(routerNavigations()).toEqual(["/account/reminders"]);
    const { notifications } = await show(<RemindersRoute />, {
      notifications: { permission: "denied" },
    });
    await page.getByRole("button", { name: "Open device settings", exact: true }).click();
    expect(notifications.settingsOpened()).toBe(1);
    await expect.element(page.getByRole("switch", { name: "Low-stock alerts" })).toBeVisible();
  });
});
