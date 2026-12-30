import { CapshugApiError, useMedicines, useSession, useSubscription } from "@capshug/client";
import { importOnDevice } from "@quintal/import/client";
import type { DeviceStorage } from "@quintal/api/client";
import { memoryStorage } from "@quintal/api/client/local";
import { forgetRouterNavigations, setRouterHistory } from "@quintal/mobile-testing/expo-router";
import type { CapshugSandbox } from "@capshug/client/sandbox";
import { useState } from "react";
import { Text } from "react-native";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import ImportRoute from "../../app/import.tsx";
import { useTestScreen } from "../../testing/screen.tsx";
import { oldCapshugPhones } from "../import/fixtures.ts";
import { EntryGate } from "./entry-gate.tsx";

afterEach(() => {
  forgetRouterNavigations();
});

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
    <EntryGate account={session.data?.account}>
      {({ firstScreen }) =>
        firstScreen === "/" ? <Today /> : <Text>{`Opened ${firstScreen}`}</Text>
      }
    </EntryGate>
  );
}

function outage(client: CapshugSandbox, operation: "subscription" | "listMedicines") {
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

  test.each(["subscription", "listMedicines"] as const)(
    "a %s request that keeps failing shows the spinner once, then opens Today and stays there",
    async (operation) => {
      let request = { calls: { count: 0 }, answerFirst: () => {} };
      await show(<App />, {
        before: async (client) => {
          if (operation === "listMedicines") await client.lapse();
          request = outage(client, operation);
        },
      });
      await expect.element(page.getByLabelText("Capshug")).toBeInTheDocument();
      request.answerFirst();
      await expect.element(page.getByText("Today, mount 1, 2 failed reads")).toBeVisible();
      expect(request.calls.count).toBe(2);
      expect(todayMounts).toBe(1);
      await expect.element(page.getByLabelText("Capshug")).not.toBeInTheDocument();
      await expect.element(page.getByRole("button", { name: "Try again" })).not.toBeInTheDocument();
    },
  );

  test("SUB-12: a lapsed subscriber with medicines keeps reading Today", async () => {
    await show(<App />, {
      before: async (client) => {
        await client.createMedicine({
          id: client.newId(),
          name: "Losartana",
          form: "pill",
          schedules: [{ id: client.newId(), kind: "as_needed", startsOn: "2026-12-04" }],
        });
        await client.lapse();
      },
    });
    await expect.element(page.getByText("Today, mount 1, 0 failed reads")).toBeVisible();
  });

  test("a failed receipt lookup offers another check before asking someone to subscribe", async () => {
    await show(<App />, {
      before: async (client) => {
        await client.lapse();
        client.failNext(
          "legacyImportReceipt",
          new CapshugApiError(503, { error: "subscription_check_failed" }),
        );
      },
    });
    await expect
      .element(page.getByText("Capshug couldn't check your subscription just now. Try again."))
      .toBeVisible();
    await page.getByRole("button", { name: "Try again" }).click();
    await expect.element(page.getByText("Opened /subscribe")).toBeVisible();
  });
});

function ReturningApp() {
  const session = useSession();
  if (session.isPending) return null;
  return (
    <>
      <EntryGate account={session.data?.account}>
        {({ firstScreen }) => <Text>{`Under the import: ${firstScreen}`}</Text>}
      </EntryGate>
      <ImportRoute />
    </>
  );
}

describe("SUB-5: coming back from the old app", () => {
  const { show } = useTestScreen();

  test.each([null, "2030-01-01T00:00:00.000Z"])(
    "linked access with expiry %s opens Today after import",
    async (expiresAt) => {
      setRouterHistory({ pathname: "/import" });
      const { client } = await show(<ReturningApp />, {
        oldApp: oldCapshugPhones.everyday,
        subscribedUntil: expiresAt ?? undefined,
      });
      await page.getByRole("button", { name: "Not now", exact: true }).click();
      await expect.element(page.getByText("Under the import: /", { exact: true })).toBeVisible();
      expect(await client.subscription()).toEqual({ active: true, expiresAt });
    },
  );

  test("an unlinked store purchase stays unclaimed when someone skips import", async () => {
    setRouterHistory({ pathname: "/import" });
    const { client } = await show(<ReturningApp />, {
      oldApp: oldCapshugPhones.everyday,
      subscribed: false,
      storeHoldsPurchase: true,
    });
    await expect.element(page.getByText("Under the import: /import")).toBeVisible();
    await page.getByRole("button", { name: "Not now", exact: true }).click();
    await page.getByRole("button", { name: "I didn't have Pro", exact: true }).click();
    await expect.element(page.getByText("Under the import: /import")).not.toBeInTheDocument();
    expect((await client.subscription()).active).toBe(false);
    await expect.element(page.getByText("Under the import: /subscribe")).toBeVisible();
  });
});

async function afterTheImport(client: CapshugSandbox, phone: DeviceStorage) {
  await client.lapse();
  const account = (await client.session())?.account.id ?? "";
  await importOnDevice(phone, "capshug").remember(account, "seen");
}

describe("SUB-5: the next launch, once the import is answered and the old data is no longer read", () => {
  const { show } = useTestScreen();

  test("a store purchase remains unclaimed on relaunch after the import was answered", async () => {
    const phone = memoryStorage();
    await show(<ReturningApp />, {
      oldApp: oldCapshugPhones.everyday,
      phone,
      storeHoldsPurchase: true,
      onboardingLeftAt: {
        step: "paywall",
        answers: { medicines: ["one_or_two"], trouble: ["forgetting"], found_us: ["google"] },
      },
      before: (client) => afterTheImport(client, phone),
    });
    await expect.element(page.getByText("Under the import: /subscribe")).toBeVisible();
  });
});
