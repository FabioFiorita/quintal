import { localPassword } from "@quintal/auth/client/local";
import type { SocialSignInLink } from "@quintal/auth/contracts";
import { invitedQuery } from "@tastik/contracts";
import { createLocalTastikClient, createLocalTastikWorld } from "@tastik/client/local";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { useTestApp } from "../../testing.tsx";

const fromTheEmail = `/?${invitedQuery}`;

describe("someone invited to a list", () => {
  const { state, open } = useTestApp(320);
  const heading = () => page.getByRole("heading", { level: 1 });
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const waiting = () =>
    page.getByText(
      "A shared list is waiting for you. Use the email address that got the invitation.",
    );

  async function groceriesFor(email: string) {
    const world = createLocalTastikWorld();
    const ana = createLocalTastikClient({ world, account: "ana@example.com", name: "Ana" });
    const list = await ana.createList({ id: ana.newId(), name: "Groceries", kind: "simple" });
    await ana.invite(list.id, { email });
    return world;
  }

  async function fill(email: string) {
    await page.getByRole("textbox", { name: "Email" }).fill(email);
    await page.getByLabelText("Password").fill(localPassword);
  }

  test("creates an account from the email and opens the invitation, without the first run", async () => {
    const client = open(fromTheEmail, {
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
    await client.openLink(client.lastEmail("cleo@example.com", "verify_email")!.link);
    await button("I've confirmed").click();
    await expect.element(button("Accept Groceries")).toBeVisible();
    expect(state.analytics.read().filter((entry) => entry.event.startsWith("onboarding"))).toEqual(
      [],
    );
  });

  test("signs in from the email and opens the invitation", async () => {
    open(fromTheEmail, {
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

  test("a mistyped email goes back to the invitation, not to the first run", async () => {
    open(fromTheEmail, {
      world: await groceriesFor("cleo@example.com"),
      signedOut: true,
      subscribed: false,
    });
    await fill("cloe@example.com");
    await button("Create account").click();
    await expect.element(heading()).toHaveTextContent("Check your email");
    await button("Use a different email").click();
    await expect.element(waiting()).toBeVisible();
    await expect.element(button("Create account")).toBeVisible();
  });

  test("already signed in, the email opens the invitations and not the last list", async () => {
    let release = () => {};
    const bea = open(fromTheEmail, {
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

  test("Apple and Google come back to the invitation", async () => {
    const asked: SocialSignInLink[] = [];
    open(fromTheEmail, {
      signedOut: true,
      before: (client) => {
        const link = client.socialSignInLink.bind(client);
        client.socialSignInLink = async (input) => {
          asked.push(input);
          return link(input);
        };
      },
    });
    await button("Continue with Google").click();
    const invited = `${import.meta.env.BASE_URL}welcome?${invitedQuery}`;
    await expect
      .poll(() => asked)
      .toEqual([{ provider: "google", returnTo: invited, returnOnFailure: invited }]);
  });

  test("says it in Portuguese", async () => {
    open(fromTheEmail, { locale: "pt-BR", signedOut: true });
    await expect.element(heading()).toHaveTextContent("Crie sua conta");
    await expect
      .element(
        page.getByText(
          "Uma lista compartilhada está esperando por você. Use o e-mail que recebeu o convite.",
        ),
      )
      .toBeVisible();
  });
});
