import {
  forgetRouterNavigations,
  routerNavigations,
  setRouterHistory,
} from "@quintal/mobile-testing/expo-router";
import { sandboxPassword } from "@quintal/api/sandbox/address";
import { useSession } from "@tastik/client";
import { openTastikSandbox } from "@tastik/client/sandbox";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { thisPage, useTestScreen } from "../../testing/screen.tsx";
import { ListsScreen } from "../lists/screen.tsx";
import { EntryGate } from "../paywall/entry-gate.tsx";
import { OnboardingScreen } from "./screen.tsx";

const button = (name: string) => page.getByRole("button", { name, exact: true });
const title = (name: string) => page.getByRole("heading", { name, exact: true });

function WelcomeOrLists() {
  const session = useSession();
  return (
    <EntryGate account={session.data?.account}>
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
    const ana = await openTastikSandbox({
      ...thisPage,
      account: "ana@example.com",
      name: "Ana",
    });
    const list = await ana.createList({ id: ana.newId(), name: "Groceries", kind: "simple" });
    await ana.invite(list.id, { email });
    return { ana, list };
  }

  test("opens the email signed out on creating the account, not on the first run", async () => {
    setRouterHistory({ canGoBack: false, params: { invited: "1" } });
    await show(<WelcomeOrLists />, { locale: "en", signedOut: true });
    await expect.element(title("Create your account")).toBeVisible();
    await expect
      .element(
        page.getByText(
          "A shared list is waiting for you. Use the email address that got the invitation. If you hide your email with Apple, this invitation may not reach your account.",
        ),
      )
      .toBeVisible();
  });

  test("signs in from the invitation, opens the shared list, and New list starts the first run", async () => {
    setRouterHistory({ canGoBack: false, params: { invited: "1" } });
    const { ana, list } = await groceriesFor("bea@example.com");
    await show(<WelcomeOrLists />, {
      world: ana,
      account: "bea@example.com",
      name: "Bea",
      subscribed: false,
      signedOut: true,
    });
    await button("I already have an account").click();
    await page.getByRole("textbox", { name: "Email" }).fill("bea@example.com");
    await page.getByRole("textbox", { name: "Password" }).fill(sandboxPassword);
    await button("Sign in").click();
    await page.getByRole("button", { name: "Accept Groceries" }).click();
    await expect.poll(routerNavigations).toEqual([`/lists/${list.id}`]);
    await button("New list").first().click();
    expect(routerNavigations().at(-1)).toBe("/first-list");
  });
});
