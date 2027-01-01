import { sandboxPassword } from "@quintal/api/sandbox/address";
import { invitedQuery } from "@tastik/contracts";
import { openTastikSandbox } from "@tastik/client/sandbox";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { thisPage, useTestApp } from "../../testing.tsx";

const fromTheEmail = `/?${invitedQuery}`;

describe("someone invited to a list", () => {
  const { state, open } = useTestApp(320);
  const heading = () => page.getByRole("heading", { level: 1 });
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const waiting = () =>
    page.getByText(
      "A shared list is waiting for you. Use the email address that got the invitation. If you hide your email with Apple, this invitation may not reach your account.",
    );

  async function groceriesFor(email: string) {
    const ana = await openTastikSandbox({
      ...thisPage,
      account: "ana@example.com",
      name: "Ana",
    });
    const list = await ana.createList({ id: ana.newId(), name: "Groceries", kind: "simple" });
    await ana.invite(list.id, { email });
    return ana;
  }

  async function fill(email: string) {
    await page.getByRole("textbox", { name: "Email" }).fill(email);
    await page.getByLabelText("Password").fill(sandboxPassword);
  }

  test("creates an account from the email and opens the invitation, without the first run", async () => {
    const client = await open(fromTheEmail, {
      world: await groceriesFor("cleo@example.com"),
      signedOut: true,
      subscribed: false,
    });
    await expect.element(heading()).toHaveTextContent("Create your account");
    await expect.element(waiting()).toBeVisible();
    expect(document.documentElement.scrollWidth).toBe(320);
    await fill("cleo@example.com");
    await button("Create account").click();
    await expect.element(heading()).toHaveTextContent("Check your email");
    await client.openLink((await client.lastEmail("cleo@example.com", "verify_email"))!.link);
    await button("I've confirmed").click();
    await expect.element(button("Accept Groceries")).toBeVisible();
    expect(state.analytics.read().filter((entry) => entry.event.startsWith("onboarding"))).toEqual(
      [],
    );
    await button("Accept Groceries").click();
    await expect.element(page.getByRole("dialog", { name: "Your name" })).toBeVisible();
    expect(await client.listLists()).toEqual([]);
  });

  test("a mistyped email goes back to the invitation, not to the first run", async () => {
    await open(fromTheEmail, {
      world: await groceriesFor("cleo@example.com"),
      signedOut: true,
      subscribed: false,
    });
    await fill("cloe@example.com");
    await button("Create account").click();
    await expect.element(heading()).toHaveTextContent("Check your email");
    await button("Use a different email").click();
    await expect.element(waiting()).toBeVisible();
  });

  test("signs in from the email and opens the invitation", async () => {
    await open(fromTheEmail, {
      world: await groceriesFor("bea@example.com"),
      account: "bea@example.com",
      signedOut: true,
      subscribed: false,
    });
    await button("I already have an account").click();
    await expect.element(heading()).toHaveTextContent("Sign in to your account");
    await expect.element(waiting()).toBeVisible();
    await fill("bea@example.com");
    await button("Sign in").click();
    await expect.element(button("Accept Groceries")).toBeVisible();
  });

  test("already signed in, the email opens the invitations and not the last list", async () => {
    let release = () => {};
    const bea = await open(fromTheEmail, {
      world: await groceriesFor("bea@example.com"),
      account: "bea@example.com",
      before: (client) => (release = client.holdNext("subscription")),
    });
    const packing = await bea.createList({ id: bea.newId(), name: "Packing", kind: "simple" });
    await bea.updatePreferences({ lastListId: packing.id });
    release();
    await expect.element(button("Accept Groceries")).toBeVisible();
    await expect.element(heading()).toHaveTextContent("Your lists");
  });
});
