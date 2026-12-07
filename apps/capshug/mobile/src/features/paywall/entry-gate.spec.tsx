import { CapshugApiError, useMedicines, useSession, useSubscription } from "@capshug/client";
import type { LocalCapshugClient } from "@capshug/client/local";
import { useState } from "react";
import { Text } from "react-native";
import { beforeEach, describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { useTestScreen } from "../../testing/screen.tsx";
import { EntryGate } from "./entry-gate.tsx";

let todayMounts = 0;

function Today() {
  const [mount] = useState(() => (todayMounts += 1));
  const subscription = useSubscription();
  const medicines = useMedicines();
  const failedReads = subscription.errorUpdateCount + medicines.errorUpdateCount;
  return <Text>{`Today, mount ${mount}, ${failedReads} failed reads`}</Text>;
}

function App() {
  const session = useSession();
  if (session.isPending) return null;
  return (
    <EntryGate
      account={session.data?.account.id}
      verified={session.data?.account.emailVerified === true}
      onboarded
    >
      {({ firstScreen }) =>
        firstScreen === "/" ? <Today /> : <Text>{`Opened ${firstScreen}`}</Text>
      }
    </EntryGate>
  );
}

function outage(client: LocalCapshugClient, operation: "subscription" | "listMedicines") {
  const calls = { count: 0 };
  let answerFirst = () => {};
  const firstAnswered = new Promise<void>((done) => {
    answerFirst = done;
  });
  client[operation] = async () => {
    calls.count += 1;
    if (calls.count === 1) await firstAnswered;
    throw new CapshugApiError(503, { error: "subscription_check_failed" });
  };
  return { calls, answerFirst };
}

describe("opening the app while the server can't answer", () => {
  const { show } = useTestScreen();

  beforeEach(() => {
    todayMounts = 0;
  });

  test("a subscription check that keeps failing shows the spinner once, then opens Today and stays there", async () => {
    let subscription = { calls: { count: 0 }, answerFirst: () => {} };
    await show(<App />, {
      before: async (client) => {
        subscription = outage(client, "subscription");
      },
    });
    await expect.element(page.getByLabelText("Capshug")).toBeInTheDocument();
    subscription.answerFirst();
    await expect.element(page.getByText("Today, mount 1, 2 failed reads")).toBeVisible();
    expect(subscription.calls.count).toBe(2);
    expect(todayMounts).toBe(1);
    await expect.element(page.getByLabelText("Capshug")).not.toBeInTheDocument();
    await expect.element(page.getByRole("button", { name: "Try again" })).not.toBeInTheDocument();
    await expect.element(page.getByText("Opened /subscribe")).not.toBeInTheDocument();
  });

  test("a lapsed account whose medicines keep failing opens Today instead of the paywall", async () => {
    let medicines = { calls: { count: 0 }, answerFirst: () => {} };
    await show(<App />, {
      before: async (client) => {
        client.lapse();
        medicines = outage(client, "listMedicines");
      },
    });
    await expect.element(page.getByLabelText("Capshug")).toBeInTheDocument();
    medicines.answerFirst();
    await expect.element(page.getByText("Today, mount 1, 2 failed reads")).toBeVisible();
    expect(medicines.calls.count).toBe(2);
    expect(todayMounts).toBe(1);
    await expect.element(page.getByRole("button", { name: "Try again" })).not.toBeInTheDocument();
    await expect.element(page.getByText("Opened /subscribe")).not.toBeInTheDocument();
  });

  test("an account that hasn't confirmed its email opens Check your email without checking the subscription", async () => {
    let subscription = { calls: { count: 0 }, answerFirst: () => {} };
    await show(<App />, {
      before: async (client) => {
        await client.signUp({ email: "ana@example.com", password: "correct horse battery" });
        subscription = outage(client, "subscription");
      },
    });
    await expect.element(page.getByText("Opened /verify-email")).toBeVisible();
    expect(subscription.calls.count).toBe(0);
  });
});

describe("SUB-12: telling the server the app opened", () => {
  const { show } = useTestScreen();

  function leaveAndReturn() {
    for (const visibilityState of ["hidden", "visible"]) {
      Object.defineProperty(document, "visibilityState", {
        value: visibilityState,
        configurable: true,
      });
      document.dispatchEvent(new Event("visibilitychange"));
    }
  }

  test("each launch and return counts, even when the app opens on the paywall", async () => {
    const { client } = await show(<App />, { before: async (client) => client.lapse() });
    await expect.element(page.getByText("Opened /subscribe")).toBeVisible();
    await expect.poll(() => client.openings()).toBe(1);
    leaveAndReturn();
    await expect.poll(() => client.openings()).toBe(2);
  });

  test("a signed-out phone tells the server nothing", async () => {
    const { client } = await show(<App />, { before: async (client) => client.signOut() });
    await expect.element(page.getByText("Opened /sign-in")).toBeVisible();
    leaveAndReturn();
    expect(client.openings()).toBe(0);
  });
});
