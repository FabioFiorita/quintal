import { useSession, useSubscription } from "@capshug/client";
import type { LocalCapshugClient } from "@capshug/client/local";
import type { CreateMedicine } from "@capshug/contracts";
import { Alert, Pressable, Text } from "react-native";
import { describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { useTestScreen } from "../../testing/screen.tsx";
import { OnboardingScreen } from "../onboarding/screen.tsx";
import { EntryGate } from "./entry-gate.tsx";
import { PaywallScreen } from "./screen.tsx";

function App({ paywallOverToday = false }: { paywallOverToday?: boolean }) {
  const session = useSession();
  const active = useSubscription().data?.active;
  if (session.isPending) return null;
  return (
    <EntryGate
      account={session.data?.account.id}
      verified={session.data?.account.emailVerified === true}
    >
      {({ firstScreen, opensAddMedicine, openedAddMedicine }) => (
        <>
          <Text>{`Opens ${firstScreen}`}</Text>
          {opensAddMedicine ? (
            <Pressable role="button" onPress={openedAddMedicine}>
              <Text>Then Add medicine</Text>
            </Pressable>
          ) : null}
          {active ? <Text>Subscribed</Text> : null}
          {firstScreen === "/subscribe" || paywallOverToday ? <PaywallScreen /> : null}
        </>
      )}
    </EntryGate>
  );
}

const opened: string[] = [];

function FirstRunApp() {
  const session = useSession();
  if (session.isPending) return null;
  return (
    <EntryGate
      account={session.data?.account.id}
      verified={session.data?.account.emailVerified === true}
    >
      {({ firstScreen, opensAddMedicine }) => {
        opened.push(firstScreen);
        return firstScreen === "/onboarding" ? (
          <OnboardingScreen />
        ) : (
          <Text>{`Opens ${firstScreen}${opensAddMedicine ? ", then Add medicine" : ""}`}</Text>
        );
      }}
    </EntryGate>
  );
}

async function addLosartana(client: LocalCapshugClient) {
  client.subscribe();
  await client.createMedicine({
    id: client.newId(),
    name: "Losartana",
    form: "pill",
    schedules: [{ id: client.newId(), kind: "as_needed", startsOn: "2026-12-04" }],
  });
  client.lapse();
}

const keptLosartana: CreateMedicine = {
  id: "00000000-0000-4000-8000-0000000000b1",
  name: "Losartana",
  form: "pill",
  stock: 30,
  schedules: [
    {
      id: "00000000-0000-4000-8000-0000000000b2",
      kind: "times",
      startsOn: "2026-12-04",
      times: [{ time: "08:00", amount: 1 }],
      every: 1,
      unit: "day",
    },
  ],
};

describe("ONB-3: after subscribing", () => {
  const { show } = useTestScreen();

  test("a new subscriber with no medicines yet goes to Today, then Add medicine once", async () => {
    const { client } = await show(<App />, { subscribed: false });
    await expect.element(page.getByText("Opens /subscribe")).toBeVisible();
    await page.getByRole("button", { name: "$19.99 a year, first week free" }).click();
    await expect.element(page.getByText("Opens /", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Then Add medicine" }).click();
    await expect.element(page.getByText("Then Add medicine")).not.toBeInTheDocument();
    expect((await client.subscription()).active).toBe(true);
  });

  test("buying on the first run's paywall goes straight to Today and Add medicine, never the paywall on its own", async () => {
    opened.length = 0;
    await show(<FirstRunApp />, {
      subscribed: false,
      onboardingLeftAt: {
        step: "paywall",
        answers: { trouble: ["forgetting"], found_us: ["google"] },
      },
    });
    await page.getByRole("button", { name: "$19.99 a year, first week free" }).click();
    await expect.element(page.getByText("Opens /, then Add medicine")).toBeVisible();
    expect(opened).not.toContain("/subscribe");
  });

  test("buying with a medicine set up in the first run opens Today with it, and never Add medicine", async () => {
    opened.length = 0;
    const { client, analytics, firstMedicine } = await show(<FirstRunApp />, {
      subscribed: false,
      onboardingLeftAt: {
        step: "paywall",
        answers: { trouble: ["forgetting"], found_us: ["google"] },
      },
      firstMedicineKept: keptLosartana,
    });
    await page.getByRole("button", { name: "$19.99 a year, first week free" }).click();
    await expect.element(page.getByText("Opens /", { exact: true })).toBeVisible();
    await expect
      .poll(async () => (await client.listMedicines()).map(({ name, stock }) => [name, stock]))
      .toEqual([["Losartana", 30]]);
    await expect.poll(() => firstMedicine.saved()).toBeNull();
    await expect.element(page.getByText("Opens /, then Add medicine")).not.toBeInTheDocument();
    expect(opened).not.toContain("/subscribe");
    expect(analytics.read()).toContainEqual({
      event: "medicine_added",
      properties: { created_via: "manual" },
    });
    expect(JSON.stringify(analytics.readAll())).not.toContain("Losartana");
  });

  test("an account with no room for one more person says the first run's medicine wasn't saved", async () => {
    const alert = vi.spyOn(Alert, "alert").mockImplementation(() => undefined);
    const { client } = await show(<App />, {
      firstMedicineKept: {
        ...keptLosartana,
        person: { id: "00000000-0000-4000-8000-0000000000d1", name: "Mom" },
      },
      before: async (account) => {
        await addLosartana(account);
        account.subscribe();
        for (const name of ["Dad", "Bia", "Leo", "Rui"]) {
          await account.createPerson({ id: account.newId(), name });
        }
      },
    });
    await expect
      .poll(() => alert.mock.calls.map(([title]) => title))
      .toEqual([
        "The medicine you just set up wasn't saved. An account has room for 5 people, you included.",
      ]);
    expect(await client.listMedicines()).toHaveLength(1);
  });

  test("restoring a purchase opens Today", async () => {
    const { purchases } = await show(<App />, { subscribed: false });
    purchases.storeHoldsPurchase();
    await page.getByRole("button", { name: "Restore purchases" }).click();
    await expect.element(page.getByText("Subscribed", { exact: true })).toBeVisible();
    await expect.element(page.getByText("Opens /", { exact: true })).toBeVisible();
    await expect.element(page.getByText("Then Add medicine")).not.toBeInTheDocument();
  });

  test("a returning subscriber who already has medicines stays on Today", async () => {
    await show(<App paywallOverToday />, { before: addLosartana });
    await expect.element(page.getByText("Opens /", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "$3.99 a month" }).click();
    await expect.element(page.getByText("Subscribed", { exact: true })).toBeVisible();
    await expect.element(page.getByText("Opens /", { exact: true })).toBeVisible();
    await expect.element(page.getByText("Then Add medicine")).not.toBeInTheDocument();
  });
});
