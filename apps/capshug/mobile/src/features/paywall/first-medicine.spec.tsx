import { useSession, useSubscription } from "@capshug/client";
import type { LocalCapshugClient } from "@capshug/client/local";
import { Pressable, Text } from "react-native";
import { describe, expect, test } from "vitest";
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
        answers: { medicines: ["one_or_two"], trouble: ["forgetting"], found_us: ["google"] },
      },
    });
    await page.getByRole("button", { name: "$19.99 a year, first week free" }).click();
    await expect.element(page.getByText("Opens /, then Add medicine")).toBeVisible();
    expect(opened).not.toContain("/subscribe");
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
