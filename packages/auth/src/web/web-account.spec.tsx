import { sandboxPassword } from "@quintal/api/sandbox/address";
import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { SignInMethod, SocialSignInLink } from "../contracts/schemas.ts";
import type { PrepareExample } from "../testing/example-sandbox.ts";
import { useWebAccountTest } from "./testing/account.tsx";

const { showAccount } = useWebAccountTest(320);
const button = (name: string) => page.getByRole("button", { name, exact: true });
const alert = () => page.getByRole("alert");
const signedOut = () => page.getByText("Signed out");

const signsInWith =
  (...methods: SignInMethod[]): PrepareExample =>
  async (client) => {
    client.signInMethods = async () => methods;
  };

test("signs out from any section", async () => {
  const { client } = await showAccount();
  await page.getByRole("tab", { name: "Security" }).click();
  await button("Sign out").click();
  await expect.element(signedOut()).toBeVisible();
  expect(await client.session()).toBeNull();
});

test("adds the name other people see, and refuses a blank one", async () => {
  const { client } = await showAccount();
  await expect.element(page.getByText("No name yet.")).toBeVisible();
  await button("Add your name").click();
  const name = page.getByRole("textbox", { name: "Name" });
  await expect.element(name).toHaveFocus();
  await expect.element(page.getByText("Friends see this name.")).toBeVisible();
  await name.fill("   ");
  await button("Save").click();
  await expect.element(alert()).toHaveTextContent("Use a name with 1 to 60 characters.");
  await name.fill("  Ana   Souza ");
  await button("Save").click();
  await expect.element(page.getByText("Ana Souza", { exact: true })).toBeVisible();
  expect((await client.session())?.account.name).toBe("Ana Souza");
  await button("Change name").click();
  await expect.element(name).toHaveValue("Ana Souza");
  await button("Cancel").click();
  await expect.element(page.getByText("Ana Souza", { exact: true })).toBeVisible();
});

describe("deleting the account", () => {
  const confirm = (name: string) => page.getByRole("alertdialog").getByRole("button", { name });

  test("asks twice, and the second time can still keep it", async () => {
    const { client } = await showAccount();
    await button("Delete account").click();
    await confirm("Delete account").click();
    await confirm("Keep my account").click();
    await expect.element(page.getByRole("alertdialog")).not.toBeInTheDocument();
    expect(await client.session()).not.toBeNull();
    await button("Delete account").click();
    await confirm("Delete account").click();
    await confirm("Delete for good").click();
    await expect.element(signedOut()).toBeVisible();
    expect(await client.session()).toBeNull();
  });

  test("says when it didn't work, and stays signed in", async () => {
    const { account, client } = await showAccount();
    account.failNext("deleteAccount", new Error("The network dropped."));
    await button("Delete account").click();
    await confirm("Delete account").click();
    await confirm("Delete for good").click();
    await expect.element(alert()).toHaveTextContent("Something went wrong.");
    expect(await client.session()).not.toBeNull();
  });
});

describe("the signed-in devices", () => {
  const phone = {
    userAgent: "Example (iPhone 16; iOS 18.2)",
    lastActiveAt: "2026-11-20T09:00:00.000Z",
  };
  const tablet = {
    userAgent: "Example (iPad; iOS 18.2)",
    lastActiveAt: "2026-11-02T09:00:00.000Z",
  };
  const signOutPhone = async () => {
    await button("Sign out of iPhone 16").click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Sign out" }).click();
  };

  test("signs out one after confirming", async () => {
    const { client } = await showAccount({ section: "security", otherDevices: [phone, tablet] });
    await expect.element(page.getByText("Active Nov 20")).toBeVisible();
    await signOutPhone();
    await expect.element(page.getByText("iPhone 16")).not.toBeInTheDocument();
    await expect.element(page.getByText("iPad", { exact: true })).toBeVisible();
    expect(await client.signedInDevices()).toHaveLength(2);
  });

  test("says when one couldn't be signed out, and keeps listing it", async () => {
    const { account, client } = await showAccount({ section: "security", otherDevices: [phone] });
    account.failNext("signOutDevice", new Error("The network dropped."));
    await signOutPhone();
    await expect.element(alert()).toHaveTextContent("The device is still signed in. Try again.");
    await expect.element(page.getByText("iPhone 16")).toBeVisible();
    expect(await client.signedInDevices()).toHaveLength(2);
  });
});

describe("ways to sign in", () => {
  const ways = () => page.getByRole("region", { name: "Ways to sign in" });

  test("opens Google to add it, and comes back to where the app asked", async () => {
    const asked: SocialSignInLink[] = [];
    const { opened } = await showAccount({
      section: "security",
      social: true,
      before: async (client) => {
        const link = client.addSignInMethodLink.bind(client);
        client.addSignInMethodLink = async (input) => {
          asked.push(input);
          return link(input);
        };
      },
    });
    await expect.element(ways().getByText("Password")).toBeVisible();
    await expect.element(button("Connect Apple")).toBeVisible();
    await button("Connect Google").click();
    await expect.poll(() => opened).toEqual([expect.stringContaining("accounts.google.com")]);
    expect(asked).toEqual([
      { provider: "google", returnTo: "/account", returnOnFailure: "/account?adding=google" },
    ]);
  });

  test("offers only a password where a provider's page can't open", async () => {
    const { client } = await showAccount({ section: "security", before: signsInWith("google") });
    await expect.element(ways().getByText("Google")).toBeVisible();
    expect(ways().getByText("Apple").elements()).toHaveLength(0);
    const create = ways().getByRole("button", { name: "Create a password" });
    await create.click();
    const asked = page.getByRole("alertdialog", { name: "Create a password?" });
    await asked.getByRole("button", { name: "Send the link" }).click();
    await expect.element(page.getByText(/^We sent the link to /)).toBeVisible();
    expect(create.elements()).toHaveLength(0);
    expect(await client.session()).not.toBeNull();
  });

  test("changes the password after checking the current one", async () => {
    const { client } = await showAccount({ section: "security" });
    const email = (await client.session())?.account.email ?? "";
    await button("Change password").click();
    const form = page.getByRole("form", { name: "Change password" });
    const current = form.getByLabelText("Current password");
    const next = form.getByLabelText("New password");
    const save = form.getByRole("button", { name: "Change password" });
    await current.fill("not the password");
    await next.fill("a brand new password");
    await save.click();
    await expect.element(current).toHaveAccessibleDescription("That password isn't right.");
    await current.fill(sandboxPassword);
    await next.fill("short");
    await save.click();
    await expect.element(form.getByRole("alert")).toHaveTextContent("At least 8 characters.");
    await next.fill("a brand new password");
    await save.click();
    await expect.element(form).not.toBeInTheDocument();
    await client.signOut();
    expect(await client.signIn({ email, password: "a brand new password" })).toMatchObject({
      account: { email },
    });
  });
});

describe("two-step sign-in", () => {
  const section = () => page.getByRole("form", { name: "Two-step sign-in" });
  const backupCodes = () =>
    page.getByRole("list", { name: "Save your backup codes" }).getByRole("listitem");

  type Shown = Awaited<ReturnType<typeof showAccount>>;

  async function turnOn({ account }: Shown) {
    await button("Turn on two-step sign-in").click();
    await section().getByLabelText("Your password").fill(sandboxPassword);
    await button("Continue").click();
    await expect.element(page.getByRole("img", { name: "Two-step sign-in" })).toBeVisible();
    await expect.element(page.getByText(/^Or type this key: [A-Z2-7]+$/)).toBeVisible();
    await section()
      .getByLabelText("Code")
      .fill(await account.authenticatorCode());
    await button("Turn on").click();
    await expect.element(page.getByText("Save your backup codes")).toBeVisible();
    expect(backupCodes().elements()).toHaveLength(10);
  }

  test("turns on with the password and an authenticator code, and off with the password", async () => {
    const shown = await showAccount({ section: "security" });
    await expect.element(page.getByText(/It's off\./)).toBeVisible();
    await button("Turn on two-step sign-in").click();
    await section().getByLabelText("Your password").fill("not the password");
    await button("Continue").click();
    await expect.element(alert()).toHaveTextContent("That password isn't right.");
    await button("Cancel").click();
    await turnOn(shown);
    await button("Done").click();
    await expect.element(page.getByText(/It's on\./)).toBeVisible();
    expect((await shown.client.session())?.account.twoFactorEnabled).toBe(true);
    await button("Turn off two-step sign-in").click();
    await section().getByLabelText("Your password").fill(sandboxPassword);
    await section().getByRole("button", { name: "Turn off two-step sign-in" }).click();
    await expect.element(page.getByText(/It's off\./)).toBeVisible();
    expect((await shown.client.session())?.account.twoFactorEnabled).toBe(false);
  });

  test("an account without a password is asked to create one first", async () => {
    await showAccount({ section: "security", before: signsInWith("google") });
    await expect
      .element(page.getByText("Two-step sign-in asks for your password. Create a password first."))
      .toBeVisible();
    expect(button("Turn on two-step sign-in").elements()).toHaveLength(0);
  });
});

test("a click outside the account window never closes it, so backup codes stay on screen", async () => {
  await showAccount({ inWindow: true });
  await expect.element(page.getByText("No name yet.")).toBeVisible();
  await userEvent.click(document.body, { position: { x: 2, y: 2 }, force: true });
  await page.getByRole("tab", { name: "Security" }).click();
  await expect.element(page.getByText(/It's off\./)).toBeVisible();
});
