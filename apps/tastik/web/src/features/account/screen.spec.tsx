import { sandboxPassword } from "@quintal/api/sandbox/address";
import { describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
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

  test("closes with a click outside, but not while the backup codes are shown", async () => {
    const client = await open("/");
    const clickOutside = () =>
      userEvent.click(document.body, { position: { x: 2, y: 2 }, force: true });
    await openAccountMenu();
    await page.getByRole("menuitem", { name: "Account" }).click();
    const account = page.getByRole("dialog", { name: "Account" });
    const press = (name: string) => account.getByRole("button", { name, exact: true }).click();
    await account.getByRole("tab", { name: "Security" }).click();
    await press("Turn on two-step sign-in");
    await account.getByLabelText("Your password").fill(sandboxPassword);
    await press("Continue");
    await expect.element(account.getByText(/^Or type this key:/)).toBeVisible();
    await account.getByLabelText("Code").fill(await client.authenticatorCode());
    await press("Turn on");
    await expect.element(account.getByText("Save your backup codes")).toBeVisible();
    await clickOutside();
    await press("Done");
    await expect.element(account.getByText(/It's on\./)).toBeVisible();
    await clickOutside();
    await expect.element(account).not.toBeInTheDocument();
  });
});

describe("the account page", () => {
  const { open } = useTestApp(320);
  const deleteAccount = () => page.getByRole("button", { name: "Delete account" });
  const tab = (name: string) => page.getByRole("tab", { name });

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
});
