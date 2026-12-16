import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { openAccountMenu, useTestApp } from "../../testing.tsx";

describe.each([1280, 320])("the account page at %i pixels", (width) => {
  const { state, open } = useTestApp(width);
  const heading = () => page.getByRole("heading", { level: 1 });
  const deleteAccount = () => page.getByRole("button", { name: "Delete account" });
  const tab = (name: string) => page.getByRole("tab", { name });
  const sidebar = width >= 768;

  test("opens from the account menu and deletes the account and its lists after confirming", async () => {
    const client = open("/", { lists: [{ name: "Packing", kind: "simple" }] });
    await expect.element(heading()).toHaveTextContent(sidebar ? "Packing" : "Your lists");
    expect(document.documentElement.scrollWidth).toBe(width);
    await openAccountMenu();
    await page.getByRole("menuitem", { name: "Account" }).click();
    const account = page.getByRole("dialog", { name: "Account" });
    await expect.element(account.getByText("you@example.com", { exact: true })).toBeVisible();
    expect(document.documentElement.scrollWidth).toBe(width);
    await account.getByRole("button", { name: "Delete account" }).click();
    const dialog = page.getByRole("alertdialog");
    await expect.element(dialog.getByText("Delete your account?")).toBeVisible();
    await expect
      .element(dialog.getByText(/Tastik deletes you@example.com and every list in it\./))
      .toBeVisible();
    await dialog.getByRole("button", { name: "Delete account" }).click();
    const final = page.getByRole("alertdialog", { name: "Delete everything for good?" });
    await expect
      .element(
        final.getByText(
          "Your lists in you@example.com, and everything in them, will be gone. Tastik can't bring them back.",
        ),
      )
      .toBeVisible();
    expect(await client.session()).not.toBeNull();
    await final.getByRole("button", { name: "Delete for good" }).click();
    await expect.element(heading()).toHaveTextContent("Every list in one place");
    expect(await client.session()).toBeNull();
    expect(state.analytics.read().map((entry) => entry.properties)).toEqual([
      { screen: "lists", locale: "en" },
      ...(sidebar ? [{ screen: "list", locale: "en" }] : []),
      { screen: "account", locale: "en" },
      { flow: "tastik_first_run", step_count: 11 },
      { flow: "tastik_first_run", step: "promise", kind: "promise", position: 1, step_count: 11 },
      { screen: "onboarding", locale: "en" },
    ]);
  });

  test("lists the signed-in devices and signs out one after confirming", async () => {
    const client = open("/account", {
      otherDevices: [
        { userAgent: "Tastik (iPhone 16; iOS 18.2)", lastActiveAt: "2026-11-20T09:00:00.000Z" },
        { userAgent: "Tastik (iPad; iOS 18.2)", lastActiveAt: "2026-11-02T09:00:00.000Z" },
      ],
    });
    await tab("Security").click();
    await expect.element(page.getByText("Chrome on macOS")).toBeVisible();
    await expect.element(page.getByText("This device")).toBeVisible();
    await expect.element(page.getByText("Active Nov 20")).toBeVisible();
    await page.getByRole("button", { name: "Sign out of iPhone 16" }).click();
    const dialog = page.getByRole("alertdialog", { name: "Sign out of iPhone 16?" });
    await expect.element(dialog.getByText("Your lists stay in your account.")).toBeVisible();
    await dialog.getByRole("button", { name: "Sign out" }).click();
    await expect.element(page.getByText("iPhone 16")).not.toBeInTheDocument();
    await expect.element(page.getByText("iPad", { exact: true })).toBeVisible();
    expect((await client.signedInDevices()).map(({ userAgent }) => userAgent)).toHaveLength(2);
    expect(await client.session()).not.toBeNull();
  });

  test("says so when a device couldn't be signed out, and keeps listing it", async () => {
    const client = open("/account", {
      otherDevices: [
        { userAgent: "Tastik (iPhone 16; iOS 18.2)", lastActiveAt: "2026-11-20T09:00:00.000Z" },
      ],
    });
    client.failNext("signOutDevice", new Error("The network dropped."));
    await tab("Security").click();
    await page.getByRole("button", { name: "Sign out of iPhone 16" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Sign out" }).click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("The device is still signed in. Try again.");
    await expect.element(page.getByText("iPhone 16")).toBeVisible();
    expect(await client.signedInDevices()).toHaveLength(2);
  });

  test("signs out of the other devices and stays signed in here", async () => {
    const client = open("/account", {
      otherDevices: [
        { userAgent: "Tastik (iPhone 16; iOS 18.2)", lastActiveAt: "2026-11-20T09:00:00.000Z" },
      ],
    });
    await tab("Security").click();
    await page.getByRole("button", { name: "Sign out of other devices" }).click();
    const dialog = page.getByRole("alertdialog", { name: "Sign out of the other devices?" });
    await expect.element(dialog.getByText("This device stays signed in.")).toBeVisible();
    await dialog.getByRole("button", { name: "Sign out of other devices" }).click();
    await expect.element(page.getByText("iPhone 16")).not.toBeInTheDocument();
    await expect
      .element(page.getByRole("button", { name: "Sign out of other devices" }))
      .not.toBeInTheDocument();
    expect(await client.signedInDevices()).toHaveLength(1);
    expect(await client.session()).not.toBeNull();
  });

  test("adds the name people see when you share, and refuses a blank one", async () => {
    const client = open("/account");
    await expect
      .element(page.getByText("No name yet. People you share lists with see your email instead."))
      .toBeVisible();
    await page.getByRole("button", { name: "Add your name" }).click();
    const name = page.getByRole("textbox", { name: "Name" });
    await expect.element(name).toHaveFocus();
    await expect
      .element(page.getByText("People you share lists with see this name."))
      .toBeVisible();
    await name.fill("   ");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Use a name with 1 to 60 characters.");
    await name.fill("  Ana   Souza ");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect
      .element(page.getByRole("main").getByText("Ana Souza", { exact: true }))
      .toBeVisible();
    expect(document.documentElement.scrollWidth).toBe(width);
    expect((await client.session())?.account.name).toBe("Ana Souza");
    await page.getByRole("button", { name: "Change name" }).click();
    await expect.element(name).toHaveValue("Ana Souza");
    await page.getByRole("button", { name: "Cancel" }).click();
    await expect
      .element(page.getByRole("main").getByText("Ana Souza", { exact: true }))
      .toBeVisible();
  });

  test("keeps the account when the confirmation is cancelled", async () => {
    const client = open("/account");
    await deleteAccount().click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Cancel" }).click();
    await expect.element(page.getByRole("alertdialog")).not.toBeInTheDocument();
    await expect.element(heading()).toHaveTextContent("Account");
    expect(await client.session()).not.toBeNull();
  });

  test("ACC-12: the second confirmation keeps the account when asked to", async () => {
    const client = open("/account");
    await deleteAccount().click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Delete account" }).click();
    const final = page.getByRole("alertdialog", { name: "Delete everything for good?" });
    await final.getByRole("button", { name: "Keep my account" }).click();
    await expect.element(page.getByRole("alertdialog")).not.toBeInTheDocument();
    await expect.element(heading()).toHaveTextContent("Account");
    expect(await client.session()).not.toBeNull();
  });

  test("says when deleting didn't work, and stays signed in", async () => {
    const client = open("/account");
    client.failNext("deleteAccount", new Error("The network dropped."));
    await deleteAccount().click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Delete account" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Delete for good" }).click();
    await expect.element(page.getByRole("alert")).toHaveTextContent("That didn't work. Try again.");
    await expect.element(heading()).toHaveTextContent("Account");
    expect(await client.session()).not.toBeNull();
  });

  test("speaks Portuguese", async () => {
    open("/account", { locale: "pt-BR" });
    await expect.element(heading()).toHaveTextContent("Conta");
    await expect.element(page.getByRole("heading", { name: "Zona de perigo" })).toBeVisible();
    await page.getByRole("button", { name: "Apagar conta" }).click();
    await expect
      .element(page.getByRole("alertdialog").getByText("Apagar sua conta?"))
      .toBeVisible();
  });

  test("an App Store subscriber manages it in the App Store, and hears it keeps renewing before deleting", async () => {
    open("/account");
    await tab("Subscription").click();
    await expect.element(page.getByText("Your subscription has no end date.")).toBeVisible();
    const manage = page.getByRole("main").getByRole("link", { name: "Manage subscription" });
    await expect
      .element(manage)
      .toHaveAttribute("href", "https://apps.apple.com/account/subscriptions");
    await tab("Profile").click();
    await deleteAccount().click();
    const dialog = page.getByRole("alertdialog");
    await expect
      .element(dialog.getByText("Your subscription keeps renewing until you cancel it."))
      .toBeVisible();
    await expect
      .element(dialog.getByRole("link", { name: "Manage subscription" }))
      .toHaveAttribute("href", "https://apps.apple.com/account/subscriptions");
  });

  test.each([
    {
      locale: "en",
      tab: "Subscription",
      trial: ["Yearly plan", "Your free week ends on January 4, 2027, and your plan starts then."],
      monthly: ["Monthly plan", "Your subscription renews on January 4, 2027."],
    },
    {
      locale: "pt-BR",
      tab: "Assinatura",
      trial: [
        "Plano anual",
        "Sua semana grátis termina em 4 de janeiro de 2027, e seu plano começa nesse dia.",
      ],
      monthly: ["Plano mensal", "Sua assinatura renova em 4 de janeiro de 2027."],
    },
  ] as const)(
    "SET-1: names the plan and the day the free week ends or it renews ($locale)",
    async ({ locale, tab: section, trial, monthly }) => {
      const until = "2027-01-04T15:00:00.000Z";
      open("/account", {
        locale,
        before: (client) => client.subscribe({ plan: "yearly", trial: true, until }),
      });
      await tab(section).click();
      for (const text of trial) {
        await expect.element(page.getByRole("tabpanel").getByText(text)).toBeVisible();
      }
      open("/account", {
        locale,
        before: (client) => client.subscribe({ plan: "monthly", until }),
      });
      await tab(section).click();
      for (const text of monthly) {
        await expect.element(page.getByRole("tabpanel").getByText(text)).toBeVisible();
      }
    },
  );

  test("a web subscriber can manage billing and sees the risk of another charge before deletion", async () => {
    open("/account", { subscribedThrough: "web" });
    await tab("Subscription").click();
    await expect
      .element(page.getByRole("main").getByRole("link", { name: "Manage subscription" }))
      .toHaveAttribute("href", "https://portal.revenuecat.local/subscription");
    await tab("Profile").click();
    await deleteAccount().click();
    const dialog = page.getByRole("alertdialog");
    await expect
      .element(
        dialog.getByText(
          "Cancel your web subscription first to avoid another charge. Automatic cancellation can fail.",
        ),
      )
      .toBeVisible();
    await expect
      .element(dialog.getByRole("link", { name: "Manage subscription" }))
      .not.toBeInTheDocument();
  });

  test("without a subscription there is nothing to manage, and Subscribe opens the plans", async () => {
    open("/account", { subscribed: false });
    await expect
      .element(page.getByRole("main").getByText("you@example.com", { exact: true }))
      .toBeVisible();
    await deleteAccount().click();
    await expect
      .element(page.getByText("Your subscription keeps renewing until you cancel it."))
      .not.toBeInTheDocument();
    await page.getByRole("alertdialog").getByRole("button", { name: "Cancel" }).click();
    await tab("Subscription").click();
    await expect.element(page.getByText("You don't have a subscription.")).toBeVisible();
    await expect
      .element(page.getByRole("link", { name: "Manage subscription" }))
      .not.toBeInTheDocument();
    await page.getByRole("tabpanel").getByRole("link", { name: "Subscribe" }).click();
    await expect.element(heading()).toHaveTextContent("Subscribe to keep your lists");
  });

  test("keeps Sign out out of Profile and signs out from any section of the page", async () => {
    const client = open("/account");
    const signOut = page.getByRole("main").getByRole("button", { name: "Sign out", exact: true });
    await expect.element(tab("Profile")).toHaveAttribute("aria-selected", "true");
    await expect.element(signOut).toBeVisible();
    await expect
      .element(page.getByRole("tabpanel").getByRole("button", { name: "Sign out", exact: true }))
      .not.toBeInTheDocument();
    await tab("Security").click();
    await signOut.click();
    await expect.element(heading()).toHaveTextContent("Every list in one place");
    expect(await client.session()).toBeNull();
  });

  test("signs out from the dialog while another section is open", async () => {
    const client = open("/", { lists: [{ name: "Packing", kind: "simple" }] });
    await openAccountMenu();
    await page.getByRole("menuitem", { name: "Connected assistants" }).click();
    const account = page.getByRole("dialog", { name: "Account" });
    await expect
      .element(account.getByRole("tab", { name: "Assistants" }))
      .toHaveAttribute("aria-selected", "true");
    const signOut = account.getByRole("button", { name: "Sign out", exact: true });
    await expect.element(signOut).toBeVisible();
    await account.getByRole("tab", { name: "Profile" }).click();
    await expect.element(account.getByText("you@example.com", { exact: true })).toBeVisible();
    await expect
      .element(account.getByRole("tabpanel").getByRole("button", { name: "Sign out", exact: true }))
      .not.toBeInTheDocument();
    await expect.element(signOut).toBeVisible();
    await account.getByRole("tab", { name: "Security" }).click();
    await signOut.click();
    await expect.element(heading()).toHaveTextContent("Every list in one place");
    expect(await client.session()).toBeNull();
  });

  test("opens the dialog on the section the menu names, and on Profile from Account", async () => {
    open("/", { lists: [{ name: "Packing", kind: "simple" }] });
    await openAccountMenu();
    await page.getByRole("menuitem", { name: "Connected assistants" }).click();
    const account = page.getByRole("dialog", { name: "Account" });
    await expect
      .element(account.getByRole("tab", { name: "Assistants" }))
      .toHaveAttribute("aria-selected", "true");
    expect(account.getByRole("tablist").element().getAttribute("aria-orientation")).toBe(
      width >= 640 ? "vertical" : null,
    );
    await expect.element(account.getByText("http://tastik.local/api/mcp")).toBeVisible();
    await account.getByRole("button", { name: "Close" }).click();
    await expect.element(account).not.toBeInTheDocument();
    await openAccountMenu();
    await page.getByRole("menuitem", { name: "Account" }).click();
    await expect
      .element(account.getByRole("tab", { name: "Profile" }))
      .toHaveAttribute("aria-selected", "true");
    await expect.element(account.getByText("you@example.com", { exact: true })).toBeVisible();
  });

  test("keeps every section of the dialog inside it in Portuguese", async () => {
    open("/", { locale: "pt-BR", subscribed: false, lists: [{ name: "Mercado", kind: "simple" }] });
    await openAccountMenu();
    await page.getByRole("menuitem", { name: "Conta" }).click();
    const account = page.getByRole("dialog", { name: "Conta" });
    for (const name of ["Perfil", "Segurança", "Assistentes", "Assinatura"]) {
      const section = account.getByRole("tab", { name });
      await section.click();
      await expect.element(section).toHaveAttribute("aria-selected", "true");
      await expect
        .element(account.getByRole("button", { name: "Sair", exact: true }))
        .toBeVisible();
      const label = section.element().querySelector("span");
      expect(label?.scrollWidth).toBe(label?.clientWidth);
      const overflowing = [account.element(), ...account.element().querySelectorAll("*")].filter(
        (element) =>
          element.scrollWidth > element.clientWidth + 1 &&
          getComputedStyle(element).overflowX !== "visible",
      );
      expect(overflowing.map((element) => `${element.className} ${element.textContent}`)).toEqual(
        [],
      );
    }
    expect(document.documentElement.scrollWidth).toBe(width);
  });
});

describe("the display name's checks", () => {
  const { open } = useTestApp(1280);
  const words = {
    en: {
      add: "Add your name",
      name: "Name",
      save: "Save",
      refused: "Use a name with 1 to 60 characters.",
    },
    "pt-BR": {
      add: "Adicionar seu nome",
      name: "Nome",
      save: "Salvar",
      refused: "Use um nome com 1 a 60 caracteres.",
    },
  } as const;

  test.each(["en", "pt-BR"] as const)(
    "refuses a blank name on the field, clears the reason once typed, and saves, in %s",
    async (locale) => {
      const w = words[locale];
      const client = open("/account", { locale });
      await page.getByRole("button", { name: w.add }).click();
      const name = page.getByRole("textbox", { name: w.name, exact: true });
      await name.fill("   ");
      await page.getByRole("button", { name: w.save, exact: true }).click();
      await expect.element(page.getByRole("alert")).toHaveTextContent(w.refused);
      await expect.element(name).toHaveAttribute("aria-invalid", "true");
      await expect.element(name).toHaveAccessibleDescription(expect.stringContaining(w.refused));
      expect((await client.session())?.account.name).toBe("");

      await name.fill("Ana");
      await expect.element(page.getByRole("alert")).not.toBeInTheDocument();
      await expect.element(name).not.toHaveAttribute("aria-invalid");
      await page.getByRole("button", { name: w.save, exact: true }).click();
      await expect.element(name).not.toBeInTheDocument();
      expect((await client.session())?.account.name).toBe("Ana");
    },
  );
});
