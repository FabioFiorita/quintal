import type { ListSeed } from "@tastik/client/local";
import { DevSettings } from "react-native";
import { afterEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import AccountRoute from "../../app/account/index.tsx";
import { useTestScreen } from "../../testing/screen.tsx";
import { ListsScreen } from "../lists/screen.tsx";

const packing: ListSeed = { name: "Packing", kind: "simple", items: [{ name: "Socks" }] };
const state = (name: string) => page.getByRole("button", { name, exact: true });
const readOnly = () => page.getByText("Your own lists are read-only until you subscribe.");

afterEach(() => {
  vi.restoreAllMocks();
});

describe("the Developer section in a development build", () => {
  const { show } = useTestScreen();

  test("Lapsed keeps the lists and makes them read-only, and No end date brings changes back", async () => {
    const { client } = await show(
      <>
        <AccountRoute />
        <ListsScreen />
      </>,
      { devTools: true, lists: [packing] },
    );
    await expect.element(page.getByRole("heading", { name: "Developer" })).toBeVisible();
    await expect.element(state("No end date")).toHaveAttribute("aria-selected", "true");
    await expect.element(readOnly()).not.toBeInTheDocument();

    await state("Lapsed").click();
    await expect.element(state("Lapsed")).toHaveAttribute("aria-selected", "true");
    await expect.element(readOnly()).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Open Packing" })).toBeVisible();
    expect((await client.subscription()).active).toBe(false);

    await state("No end date").click();
    await expect.element(state("No end date")).toHaveAttribute("aria-selected", "true");
    await expect.element(readOnly()).not.toBeInTheDocument();
    expect((await client.subscription()).active).toBe(true);
  });

  test("New account deletes the lists and ends the subscription, like a new account", async () => {
    const { client } = await show(<AccountRoute />, { devTools: true, lists: [packing] });
    await state("New account").click();
    await expect.element(state("New account")).toHaveAttribute("aria-selected", "true");
    expect(await client.listLists()).toEqual([]);
    expect((await client.subscription()).active).toBe(false);
  });

  test("Reset onboarding forgets where this device left the first run and restarts the app", async () => {
    const reload = vi.spyOn(DevSettings, "reload");
    const { onboarding } = await show(<AccountRoute />, {
      devTools: true,
      onboardingLeftAt: { step: "save_list", answers: { lists_most: ["packing"] } },
    });
    await page.getByRole("button", { name: "Reset onboarding" }).click();
    await expect.poll(() => reload.mock.calls.length).toBe(1);
    expect(await onboarding.saved()).toBeNull();
  });

  test("without devTools, as in preview and release builds, Account has no Developer section", async () => {
    await show(<AccountRoute />);
    await expect.element(page.getByRole("button", { name: "Sign out", exact: true })).toBeVisible();
    await expect.element(page.getByRole("heading", { name: "Developer" })).not.toBeInTheDocument();
    await expect
      .element(page.getByRole("button", { name: "Reset onboarding" }))
      .not.toBeInTheDocument();
  });
});
