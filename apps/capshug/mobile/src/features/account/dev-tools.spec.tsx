import type { LocalCapshugClient } from "@capshug/client/local";
import { DevSettings } from "react-native";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import TodayRoute from "../../app/(tabs)/(today)/index.tsx";
import AccountRoute from "../../app/account/index.tsx";
import { useTestScreen } from "../../testing/screen.tsx";

const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

async function addLosartana(client: LocalCapshugClient) {
  await client.createMedicine({
    id: client.newId(),
    name: "Losartana",
    form: "pill",
    stock: 10,
    schedules: [
      {
        id: client.newId(),
        kind: "times",
        startsOn: "2026-12-04",
        times: [{ time: "08:00", amount: 1 }],
        every: 1,
        unit: "day",
      },
    ],
  });
  vi.setSystemTime(new Date(2026, 11, 4, 8, 5));
}

const state = (name: string) => page.getByRole("button", { name, exact: true });
const subscriptionEnded = () => page.getByText("Your subscription ended");

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 4, 0, 30));
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("the Developer section in a development build", () => {
  const { show } = useTestScreen();

  test("Lapsed keeps the medicines and makes Today read-only, and No end date brings it back", async () => {
    const { client } = await show(
      <>
        <AccountRoute />
        <TodayRoute />
      </>,
      { devTools: true, timeZone: () => timeZone, before: addLosartana },
    );
    await expect.element(page.getByRole("heading", { name: "Developer" })).toBeVisible();
    await expect.element(state("No end date")).toHaveAttribute("aria-selected", "true");
    await expect.element(subscriptionEnded()).not.toBeInTheDocument();

    await state("Lapsed").click();
    await expect.element(state("Lapsed")).toHaveAttribute("aria-selected", "true");
    await expect.element(page.getByText("You don't have a subscription.")).toBeVisible();
    await expect.element(subscriptionEnded()).toBeVisible();
    expect((await client.subscription()).active).toBe(false);
    expect(await client.listMedicines()).toHaveLength(1);

    await state("No end date").click();
    await expect.element(state("No end date")).toHaveAttribute("aria-selected", "true");
    await expect.element(subscriptionEnded()).not.toBeInTheDocument();
    expect((await client.subscription()).active).toBe(true);
  });

  test("New account deletes the medicines and ends the subscription, like a new account", async () => {
    const { client } = await show(<AccountRoute />, { devTools: true, before: addLosartana });
    await state("New account").click();
    await expect.element(state("New account")).toHaveAttribute("aria-selected", "true");
    expect(await client.listMedicines()).toEqual([]);
    expect((await client.subscription()).active).toBe(false);
  });

  test("Reset onboarding forgets where this device left the first run and its medicine, and restarts the app", async () => {
    const reload = vi.spyOn(DevSettings, "reload");
    const { onboarding, firstMedicine } = await show(<AccountRoute />, {
      devTools: true,
      onboardingLeftAt: { step: "save_plan", answers: { for_whom: ["me"] } },
      firstMedicineKept: {
        id: "00000000-0000-4000-8000-0000000000d1",
        name: "Losartana",
        form: "pill",
        stock: null,
        schedules: [
          {
            id: "00000000-0000-4000-8000-0000000000d2",
            kind: "as_needed",
            startsOn: "2026-12-04",
          },
        ],
      },
    });
    await page.getByRole("button", { name: "Reset onboarding" }).click();
    await expect.poll(() => reload.mock.calls.length).toBe(1);
    expect(await onboarding.saved()).toBeNull();
    expect(await firstMedicine.saved()).toBeNull();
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
