import { describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { openAccountMenu, useTestApp } from "../../testing.tsx";

const heading = () => page.getByRole("heading", { level: 1 });

describe.each([1280, 320])("the account window at %i pixels", (width) => {
  const { state, open } = useTestApp(width);
  const sidebar = width >= 768;

  test("opens from the account menu and deletes the account and its lists after confirming", async () => {
    const client = await open("/", { lists: [{ name: "Packing", kind: "simple" }] });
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
});

describe("the account page", () => {
  const { open } = useTestApp(320);
  const deleteAccount = () => page.getByRole("button", { name: "Delete account" });
  const tab = (name: string) => page.getByRole("tab", { name });

  test("lists the signed-in devices and signs out one after confirming", async () => {
    const client = await open("/account", {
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
    const client = await open("/account", {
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

  test("adds the name people see when you share, and refuses a blank one", async () => {
    const client = await open("/account");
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
    expect(document.documentElement.scrollWidth).toBe(320);
    expect((await client.session())?.account.name).toBe("Ana Souza");
    await page.getByRole("button", { name: "Change name" }).click();
    await expect.element(name).toHaveValue("Ana Souza");
    await page.getByRole("button", { name: "Cancel" }).click();
    await expect
      .element(page.getByRole("main").getByText("Ana Souza", { exact: true }))
      .toBeVisible();
  });

  test("ACC-12: the second confirmation keeps the account when asked to", async () => {
    const client = await open("/account");
    await deleteAccount().click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Delete account" }).click();
    const final = page.getByRole("alertdialog", { name: "Delete everything for good?" });
    await final.getByRole("button", { name: "Keep my account" }).click();
    await expect.element(page.getByRole("alertdialog")).not.toBeInTheDocument();
    await expect.element(heading()).toHaveTextContent("Account");
    expect(await client.session()).not.toBeNull();
  });

  test("says when deleting didn't work, and stays signed in", async () => {
    const client = await open("/account");
    client.failNext("deleteAccount", new Error("The network dropped."));
    await deleteAccount().click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Delete account" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Delete for good" }).click();
    await expect.element(page.getByRole("alert")).toHaveTextContent("That didn't work. Try again.");
    await expect.element(heading()).toHaveTextContent("Account");
    expect(await client.session()).not.toBeNull();
  });

  test("an App Store subscriber manages it in the App Store, and hears it keeps renewing before deleting", async () => {
    await open("/account", { subscribedUntil: "2027-01-04T15:00:00.000Z" });
    await tab("Subscription").click();
    await expect
      .element(page.getByText("Your subscription renews on January 4, 2027."))
      .toBeVisible();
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

  test("a web subscriber can manage billing and sees the risk of another charge before deletion", async () => {
    await open("/account", {
      subscribedThrough: "web",
      subscribedUntil: "2027-01-04T15:00:00.000Z",
    });
    await tab("Subscription").click();
    await expect
      .element(page.getByRole("main").getByRole("link", { name: "Manage subscription" }))
      .toHaveAttribute("href", expect.stringMatching(/^https:\/\/portal\.revenuecat\.local\//));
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

  test("a subscription with no page to manage it is never sold again", async () => {
    await open("/account", {
      before: (client) =>
        vi.spyOn(client, "subscriptionManagement").mockResolvedValue({
          store: null,
          renews: false,
          url: null,
          plan: null,
          trial: false,
        }),
    });
    await tab("Subscription").click();
    const panel = page.getByRole("tabpanel");
    await expect.element(panel.getByText("Your subscription has no end date.")).toBeVisible();
    expect(panel.getByRole("link").elements()).toHaveLength(0);
  });

  test("keeps Sign out out of Profile and signs out from any section of the page", async () => {
    const client = await open("/account");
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
});
