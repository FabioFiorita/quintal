import { routerNavigations, systemBack } from "@quintal/mobile-testing/expo-router";
import { Linking } from "react-native";
import { describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { localAuthenticatorCode, localIdToken, localPassword } from "../client/adapters/local.ts";
import { useAccountTestScreen } from "./testing/screen.tsx";

describe("settings on the phone", () => {
  const { showSettings } = useAccountTestScreen();
  const showAccount = (options: Parameters<typeof showSettings>[1] = {}) =>
    showSettings("security", options);
  const showTwoStep = (options: Parameters<typeof showSettings>[1] = {}) =>
    showSettings("two-step", options);
  const done = () => routerNavigations().filter((path) => path === "back");

  function alert(title: string) {
    return page.getByRole("alertdialog", { name: title });
  }

  test("signs out after asking, and keeps the account", async () => {
    const { client } = await showSettings("settings");
    await expect.element(page.getByText("you@example.com", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Sign out", exact: true }).click();
    const asked = alert("Sign out of you@example.com?");
    await expect.element(asked.getByText("Your things stay in your account.")).toBeVisible();
    await asked.getByRole("button", { name: "Cancel" }).click();
    expect(await client.session()).not.toBeNull();
    await page.getByRole("button", { name: "Sign out", exact: true }).click();
    await alert("Sign out of you@example.com?").getByRole("button", { name: "Sign out" }).click();
    await expect.poll(() => client.session()).toBeNull();
  });

  const chromeOnMac =
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
  const otherDevices = [
    { userAgent: chromeOnMac, lastActiveAt: "2026-12-03T15:00:00.000Z" },
    { userAgent: "Example (iPad; iOS 18.2)", lastActiveAt: "2026-11-20T09:00:00.000Z" },
  ];
  const devicesShown = () =>
    page
      .getByRole("button", { name: /^Sign out of / })
      .elements()
      .map((button) => button.getAttribute("aria-label"))
      .filter((label) => label !== "Sign out of other devices");

  test("Devices names this device and the others, and signs one out after asking", async () => {
    const { account } = await showSettings("devices", {
      userAgent: "Example (Pixel 8; Android 15)",
      otherDevices,
    });
    await expect.element(page.getByText("Pixel 8", { exact: true })).toBeVisible();
    await expect.element(page.getByText("This device", { exact: true })).toBeVisible();
    await expect.element(page.getByText("Chrome on macOS", { exact: true })).toBeVisible();
    await expect.element(page.getByText("Active Dec 3", { exact: true })).toBeVisible();
    expect(
      page
        .getByText(/^(Pixel 8|Chrome on macOS|iPad)$/)
        .elements()
        .map((name) => name.textContent),
    ).toEqual(["Pixel 8", "Chrome on macOS", "iPad"]);
    expect(devicesShown()).toEqual(["Sign out of Chrome on macOS", "Sign out of iPad"]);
    await page.getByRole("button", { name: "Sign out of iPad" }).click();
    const asked = alert("Sign out of iPad?");
    await expect.element(asked.getByText("Your things stay in your account.")).toBeVisible();
    await asked.getByRole("button", { name: "Cancel" }).click();
    expect(devicesShown()).toHaveLength(2);
    await page.getByRole("button", { name: "Sign out of iPad" }).click();
    await alert("Sign out of iPad?").getByRole("button", { name: "Sign out" }).click();
    await expect.poll(devicesShown).toEqual(["Sign out of Chrome on macOS"]);
    expect(await account.methods.session()).not.toBeNull();
  });

  test("signing out of the other devices keeps this one signed in", async () => {
    const answered = Promise.withResolvers<void>();
    const { client } = await showSettings("devices", {
      otherDevices,
      before: async (local) => {
        const send = local.signOutOtherDevices.bind(local);
        local.signOutOtherDevices = () => answered.promise.then(send);
      },
    });
    await page.getByRole("button", { name: "Sign out of other devices" }).click();
    const asked = alert("Sign out of the other devices?");
    await expect.element(asked.getByText("This device stays signed in.")).toBeVisible();
    await asked.getByRole("button", { name: "Sign out of other devices" }).click();
    await expect.poll(devicesShown).toEqual([]);
    await expect.element(page.getByText("This device", { exact: true })).toBeVisible();
    answered.resolve();
    await expect
      .element(page.getByRole("button", { name: "Sign out of other devices" }))
      .not.toBeInTheDocument();
    expect(await client.session()).not.toBeNull();
    expect(await client.signedInDevices()).toEqual([expect.objectContaining({ thisDevice: true })]);
  });

  test("warns with the product's notice before deleting, and offers its alternative", async () => {
    const instead = vi.fn();
    const { client } = await showAccount({
      deleteNotice: "Your subscription keeps renewing until you cancel it.",
      deleteAlternative: { label: "Manage subscription", onPress: instead },
    });
    await page.getByRole("button", { name: "Delete account" }).click();
    const asked = alert("Delete your account?");
    await expect
      .element(asked.getByRole("paragraph"))
      .toHaveTextContent(
        "Example deletes you@example.com. This can't be undone. Your subscription keeps renewing until you cancel it.",
      );
    await asked.getByRole("button", { name: "Manage subscription" }).click();
    expect(instead).toHaveBeenCalledOnce();
    expect(await client.session()).not.toBeNull();
    await page.getByRole("button", { name: "Delete account" }).click();
    await alert("Delete your account?").getByRole("button", { name: "Delete account" }).click();
    await page.getByRole("button", { name: "Delete for good" }).click();
    await expect.poll(() => client.session()).toBeNull();
    await expect(
      client.signIn({ email: "you@example.com", password: localPassword }),
    ).rejects.toThrow();
  });

  test("ACC-6: deleting asks twice, and the second time says what goes and offers to keep the account first", async () => {
    const { client } = await showAccount();
    await page.getByRole("button", { name: "Delete account" }).click();
    await alert("Delete your account?").getByRole("button", { name: "Delete account" }).click();
    await expect
      .element(page.getByRole("heading", { name: "Delete everything for good?" }))
      .toBeVisible();
    await expect
      .element(
        page.getByText("Everything in you@example.com will be gone. Example can't bring it back."),
      )
      .toBeVisible();
    const finalStep = page.getByRole("dialog");
    expect(
      finalStep
        .getByRole("button")
        .elements()
        .map((button) => button.textContent)
        .filter(Boolean),
    ).toEqual(["Keep my account", "Delete for good"]);
    expect(await client.session()).not.toBeNull();

    await page.getByRole("button", { name: "Keep my account" }).click();
    await expect.element(finalStep).not.toBeInTheDocument();
    await expect.element(page.getByRole("button", { name: "Two-step sign-in" })).toBeVisible();
    expect(await client.session()).not.toBeNull();

    await page.getByRole("button", { name: "Delete account" }).click();
    await alert("Delete your account?").getByRole("button", { name: "Delete account" }).click();
    await page.getByRole("button", { name: "Delete for good" }).click();
    await expect.poll(() => client.session()).toBeNull();
  });

  test("ACC-6: the last question stays open while the account is being deleted, and says when it failed", async () => {
    const answered = Promise.withResolvers<void>();
    await showAccount({
      before: async (local) => {
        local.deleteAccount = () => answered.promise;
      },
    });
    await page.getByRole("button", { name: "Delete account" }).click();
    await alert("Delete your account?").getByRole("button", { name: "Delete account" }).click();
    const finalStep = page.getByRole("dialog");
    const close = finalStep.getByRole("button", { name: "Close" }).last();
    await finalStep.getByRole("button", { name: "Delete for good" }).click();
    await expect.element(finalStep.getByRole("button", { name: "Keep my account" })).toBeDisabled();
    await close.click();
    await expect.element(finalStep).toBeVisible();

    answered.reject(new Error("The network dropped."));
    await expect.element(finalStep.getByRole("alert")).toBeVisible();
    await close.click();
    await expect.element(finalStep).not.toBeInTheDocument();
  });

  test("the name opens its own view, which saves a tidied name and goes back", async () => {
    await showAccount();
    await page.getByRole("button", { name: "Add your name" }).click();
    expect(routerNavigations()).toEqual(["/account/name"]);
    const { client, showAgain } = await showSettings("name", {
      nameDetail: "People you share lists with see this name.",
    });
    await expect
      .element(page.getByText("People you share lists with see this name."))
      .toBeVisible();
    await page.getByRole("textbox", { name: "Name" }).fill("   ");
    await page.getByRole("button", { name: "Save" }).click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Use a name with 1 to 60 characters.");
    await page.getByRole("textbox", { name: "Name" }).fill("  Ada   Lovelace ");
    await page.getByRole("button", { name: "Save" }).click();
    await expect.poll(done).toEqual(["back"]);
    expect((await client.session())?.account.name).toBe("Ada Lovelace");
    showAgain("security");
    await expect
      .element(page.getByRole("button", { name: "Your name" }))
      .toHaveAttribute("aria-valuetext", "Ada Lovelace");
  });

  test("Change password asks for the current password and goes back once it changes", async () => {
    await showAccount();
    await page.getByRole("button", { name: "Change password" }).click();
    expect(routerNavigations()).toEqual(["/account/password"]);
    const { client } = await showSettings("password");
    const current = page.getByLabelText("Current password");
    const next = page.getByLabelText("New password");
    await expect.element(page.getByText("At least 8 characters.")).toBeVisible();
    await current.fill("not the password");
    await next.fill("a brand new password");
    await page.getByRole("button", { name: "Change password" }).click();
    await expect.element(page.getByRole("alert")).toHaveTextContent("That password isn't right.");
    await current.fill(localPassword);
    await next.fill("short");
    await page.getByRole("button", { name: "Change password" }).click();
    await expect.element(page.getByRole("alert")).toHaveTextContent("At least 8 characters.");
    expect(page.getByText(/8 characters/).elements()).toHaveLength(1);
    await next.fill("a brand new password");
    await page.getByRole("button", { name: "Change password" }).click();
    await expect.poll(done).toEqual(["back"]);
    await client.signOut();
    await expect
      .poll(() => client.signIn({ email: "you@example.com", password: "a brand new password" }))
      .toMatchObject({ account: { email: "you@example.com" } });
  });

  test("an account without a password is asked to create one before two-step sign-in", async () => {
    const google = { subject: "100000000000000000001", email: "local.person@gmail.com" };
    const { account } = await showTwoStep({
      before: async (local) => {
        await local.signOut();
        await local.signInWithIdToken({
          provider: "google",
          idToken: localIdToken("google", google),
        });
      },
    });
    await expect
      .element(page.getByText("Two-step sign-in asks for your password. Create a password first."))
      .toBeVisible();
    expect(page.getByRole("button", { name: "Turn on two-step sign-in" }).elements()).toEqual([]);
    await page.getByRole("button", { name: "Create a password" }).click();
    await page
      .getByRole("alertdialog", { name: "Create a password?" })
      .getByRole("button", { name: "Send the link" })
      .click();
    await expect.element(page.getByText(`We sent the link to ${google.email}.`)).toBeVisible();
    expect(account.lastEmail(google.email, "reset_password")).toBeDefined();
  });

  test("turns two-step sign-in on and off with the password", async () => {
    const openURL = vi.spyOn(Linking, "openURL");
    const { client, showAgain } = await showTwoStep();
    await expect.element(page.getByRole("heading")).toHaveTextContent("Two-step sign-in");
    await expect.element(page.getByText(/^It's off\./)).toBeVisible();
    await page.getByRole("button", { name: "Turn on two-step sign-in" }).click();
    await page.getByLabelText("Your password").fill("not the password");
    await page.getByRole("button", { name: "Continue" }).click();
    await expect.element(page.getByRole("alert")).toHaveTextContent("That password isn't right.");
    await page.getByLabelText("Your password").fill(localPassword);
    await page.getByRole("button", { name: "Continue" }).click();
    await expect.element(page.getByText("Or type this key: LOCALSECRET")).toBeVisible();
    await page.getByRole("button", { name: "Open in authenticator app" }).click();
    expect(openURL).toHaveBeenCalledWith(expect.stringMatching(/^otpauth:\/\//));
    await page.getByRole("textbox", { name: "Code" }).fill("000000");
    await page.getByRole("button", { name: "Turn on" }).click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("That code isn't right. Check the app and try again.");
    await page.getByRole("textbox", { name: "Code" }).fill(localAuthenticatorCode);
    await page.getByRole("button", { name: "Turn on" }).click();
    await expect.element(page.getByText("Save your backup codes")).toBeVisible();
    systemBack();
    await expect.element(page.getByText(/local-backup-1/)).toBeVisible();
    expect(done()).toEqual([]);
    await page.getByRole("button", { name: "Done" }).click();
    expect(done()).toEqual(["back"]);
    expect((await client.session())?.account.twoFactorEnabled).toBe(true);

    showAgain();
    await expect.element(page.getByText(/^It's on\./)).toBeVisible();
    await page.getByRole("button", { name: "Turn off two-step sign-in" }).click();
    await page.getByLabelText("Your password").fill(localPassword);
    await page.getByRole("button", { name: "Turn off two-step sign-in" }).click();
    await expect.poll(done).toEqual(["back", "back"]);
    expect((await client.session())?.account.twoFactorEnabled).toBe(false);
  });

  test("leaving two-step sign-in partway leaves it off and starts over next time", async () => {
    const { client, showAgain } = await showTwoStep();
    await page.getByRole("button", { name: "Turn on two-step sign-in" }).click();
    await page.getByLabelText("Your password").fill(localPassword);
    await page.getByRole("button", { name: "Continue" }).click();
    await expect.element(page.getByText(/^Or type this key: \S+$/)).toBeVisible();
    showAgain();
    expect((await client.session())?.account.twoFactorEnabled).toBe(false);
    await expect.element(page.getByText(/^It's off\./)).toBeVisible();
  });

  test("Help writes to support, and says where to write on a phone with no email app", async () => {
    const openURL = vi.spyOn(Linking, "openURL").mockRejectedValue(new Error("No Activity found"));
    await showSettings("help");
    await page.getByRole("button", { name: "Contact support", exact: true }).click();
    expect(openURL).toHaveBeenCalledWith("mailto:help@example.com");
    await expect
      .element(
        page.getByRole("alertdialog", {
          name: "No email app found. Write to help@example.com.",
        }),
      )
      .toBeVisible();
    openURL.mockRestore();
  });

  test("Help opens the store's review page, the policy, the terms and the phone's settings", async () => {
    const openURL = vi.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    const systemSettings = vi.fn();
    const { opened } = await showSettings("help", { systemSettings });
    await page.getByRole("button", { name: "Rate Example" }).click();
    expect(openURL).toHaveBeenCalledWith("https://apps.apple.com/app/example?action=write-review");
    await page.getByRole("button", { name: "Privacy Policy" }).click();
    await page.getByRole("button", { name: "Terms of Use" }).click();
    expect(opened).toEqual(["privacy", "terms"]);
    await page.getByRole("button", { name: "Device settings" }).click();
    expect(systemSettings).toHaveBeenCalledOnce();
    openURL.mockRestore();
  });
});
