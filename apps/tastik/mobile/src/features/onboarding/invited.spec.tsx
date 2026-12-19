import {
  forgetRouterNavigations,
  routerNavigations,
  setRouterHistory,
} from "@quintal/mobile-testing/expo-router";
import { localPassword } from "@quintal/auth/client/local";
import { useSession } from "@tastik/client";
import { createLocalTastikClient, createLocalTastikWorld } from "@tastik/client/local";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { useTestScreen } from "../../testing/screen.tsx";
import { ListsScreen } from "../lists/screen.tsx";
import { EntryGate } from "../paywall/entry-gate.tsx";
import { FirstListScreen } from "./first-list.tsx";
import { OnboardingScreen } from "./screen.tsx";

const button = (name: string) => page.getByRole("button", { name, exact: true });
const title = (name: string) => page.getByRole("heading", { name, exact: true });

function WelcomeOrLists() {
  const session = useSession();
  return (
    <EntryGate
      signedIn={session.data != null}
      verified={session.data?.account.emailVerified === true}
    >
      {({ welcomes }) => (welcomes ? <OnboardingScreen /> : <ListsScreen />)}
    </EntryGate>
  );
}

describe("someone invited to a list", () => {
  const { show } = useTestScreen();

  beforeEach(() => {
    forgetRouterNavigations();
    vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
  });

  afterEach(() => {
    vi.useRealTimers();
    setRouterHistory({ canGoBack: false });
  });

  async function groceriesFor(email: string) {
    const world = createLocalTastikWorld();
    const ana = createLocalTastikClient({ world, account: "ana@example.com", name: "Ana" });
    const list = await ana.createList({ id: ana.newId(), name: "Groceries", kind: "simple" });
    await ana.invite(list.id, { email });
    return { world, list };
  }

  test.each([
    [
      "en",
      "Create your account",
      "A shared list is waiting for you. Use the email address that got the invitation.",
    ],
    [
      "pt-BR",
      "Crie sua conta",
      "Uma lista compartilhada está esperando por você. Use o e-mail que recebeu o convite.",
    ],
  ] as const)(
    "opens the email signed out on creating the account in %s, not on the first run",
    async (locale, heading, line) => {
      setRouterHistory({ canGoBack: false, params: { invited: "1" } });
      await show(<WelcomeOrLists />, { locale, signedOut: true });
      await expect.element(title(heading)).toBeVisible();
      await expect.element(page.getByText(line)).toBeVisible();
    },
  );

  test("signs in from the invitation, opens the shared list, and New list starts the first run", async () => {
    setRouterHistory({ canGoBack: false, params: { invited: "1" } });
    const { world, list } = await groceriesFor("bea@example.com");
    await show(<WelcomeOrLists />, {
      world,
      account: "bea@example.com",
      name: "Bea",
      subscribed: false,
      signedOut: true,
    });
    await button("I already have an account").click();
    await page.getByRole("textbox", { name: "Email" }).fill("bea@example.com");
    await page.getByRole("textbox", { name: "Password" }).fill(localPassword);
    await button("Sign in").click();
    await page.getByRole("button", { name: "Accept Groceries" }).click();
    await expect.poll(routerNavigations).toEqual([`/lists/${list.id}`]);
    await button("New list").first().click();
    expect(routerNavigations().at(-1)).toBe("/first-list");
  });

  test("the first run starts at its first question, skips the account, and buying makes the list and goes back", async () => {
    setRouterHistory({ canGoBack: true });
    const { client, onboarding } = await show(<FirstListScreen />, { subscribed: false });
    await expect.element(title("What will your first list be?")).toBeVisible();
    expect(button("Back").query()).toBeNull();
    await expect.element(button("Close")).toBeVisible();
    await button("Trips and packing").click();
    await button("Continue").click();
    await page.getByRole("checkbox", { name: "Charger" }).click();
    await button("Continue").click();
    await button("Just me").click();
    await button("Continue").click();
    await button("Continue").click();
    await button("Google").click();
    await button("Continue").click();
    await vi.advanceTimersByTimeAsync(5000);
    await button("Continue").click();
    await button("Save my list").click();
    await expect.element(button("$14.99 a year, first week free")).toBeVisible();
    await button("Close").click();
    expect(routerNavigations()).toEqual(["back"]);

    await button("$14.99 a year, first week free").click();
    await expect.poll(routerNavigations).toEqual(["back", "back"]);
    expect((await client.subscription()).active).toBe(true);
    await expect.poll(() => onboarding.saved()).toBeNull();
  });
});
