import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { openAccountMenu, useTestApp } from "../../testing.tsx";

describe.each([1280, 320])("the account page at %i pixels", (width) => {
  const { state, open } = useTestApp(width);
  const heading = () => page.getByRole("heading", { level: 1 });
  const deleteAccount = () => page.getByRole("button", { name: "Delete account" });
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
    await expect.element(heading()).toHaveTextContent("Sign in");
    expect(await client.session()).toBeNull();
    expect(state.analytics.read().map((entry) => entry.properties)).toEqual([
      { screen: "lists", locale: "en" },
      ...(sidebar ? [{ screen: "list", locale: "en" }] : []),
      { screen: "account", locale: "en" },
      { screen: "sign_in", locale: "en" },
    ]);
  });

  test("shows the email is confirmed and signs out on every device after confirming", async () => {
    const client = open("/account");
    await expect.element(page.getByText("Your email is confirmed.")).toBeVisible();
    await expect
      .element(page.getByRole("button", { name: "Send the link again" }))
      .not.toBeInTheDocument();
    await page.getByRole("button", { name: "Sign out everywhere" }).click();
    const dialog = page.getByRole("alertdialog");
    await expect
      .element(
        dialog.getByText(
          "Tastik signs you@example.com out here and on every other device. Your lists stay in your account.",
        ),
      )
      .toBeVisible();
    await dialog.getByRole("button", { name: "Sign out everywhere" }).click();
    await expect.element(heading()).toHaveTextContent("Sign in");
    expect(await client.session()).toBeNull();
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
    await page.getByRole("button", { name: "Save name" }).click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Use a name with 1 to 60 characters.");
    await name.fill("  Ana   Souza ");
    await page.getByRole("button", { name: "Save name" }).click();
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

  test("says when deleting didn't work, and stays signed in", async () => {
    const client = open("/account");
    client.failNext("deleteAccount", new Error("The network dropped."));
    await deleteAccount().click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Delete account" }).click();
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
    const manage = page.getByRole("main").getByRole("link", { name: "Manage subscription" });
    await expect
      .element(manage)
      .toHaveAttribute("href", "https://apps.apple.com/account/subscriptions");
    await deleteAccount().click();
    const dialog = page.getByRole("alertdialog");
    await expect
      .element(dialog.getByText("Your subscription keeps renewing until you cancel it."))
      .toBeVisible();
    await expect
      .element(dialog.getByRole("link", { name: "Manage subscription" }))
      .toHaveAttribute("href", "https://apps.apple.com/account/subscriptions");
  });

  test("a web subscriber manages it in the billing portal, and deleting cancels it", async () => {
    open("/account", { subscribedThrough: "web" });
    await expect
      .element(page.getByRole("main").getByRole("link", { name: "Manage subscription" }))
      .toHaveAttribute("href", "https://portal.revenuecat.local/subscription");
    await deleteAccount().click();
    const dialog = page.getByRole("alertdialog");
    await expect
      .element(dialog.getByText("Deleting also cancels your subscription."))
      .toBeVisible();
    await expect
      .element(dialog.getByRole("link", { name: "Manage subscription" }))
      .not.toBeInTheDocument();
  });

  test("without a subscription there is nothing to manage", async () => {
    open("/account", { subscribed: false });
    await expect
      .element(page.getByRole("main").getByText("you@example.com", { exact: true }))
      .toBeVisible();
    await expect
      .element(page.getByRole("link", { name: "Manage subscription" }))
      .not.toBeInTheDocument();
    await deleteAccount().click();
    await expect
      .element(page.getByText("Your subscription keeps renewing until you cancel it."))
      .not.toBeInTheDocument();
  });
});
