import {
  CapshugApiError,
  useMedicines,
  useSession,
  useSignIn,
  useSubscription,
} from "@capshug/client";
import { localPassword } from "@quintal/auth/client/local";
import { importOnDevice } from "@quintal/import/client";
import { memoryStorage, type DeviceStorage } from "@quintal/onboarding/client";
import { forgetRouterNavigations, setRouterHistory } from "@quintal/mobile-testing/expo-router";
import type { LocalCapshugClient } from "@capshug/client/local";
import { useState } from "react";
import { Pressable, Text } from "react-native";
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
    <EntryGate
      account={session.data?.account.id}
      verified={session.data?.account.emailVerified === true}
    >
      {({ firstScreen }) =>
        firstScreen === "/" ? <Today /> : <Text>{`Opened ${firstScreen}`}</Text>
      }
    </EntryGate>
  );
}

let shownMounts = 0;

function Shown({ firstScreen }: { firstScreen: string }) {
  const [mount] = useState(() => (shownMounts += 1));
  return <Text>{`Showing ${firstScreen}, mount ${mount}`}</Text>;
}

function KeptApp() {
  const session = useSession();
  const signIn = useSignIn();
  if (session.isPending) return null;
  return (
    <EntryGate
      account={session.data?.account.id}
      verified={session.data?.account.emailVerified === true}
    >
      {({ firstScreen }) => (
        <>
          <Shown firstScreen={firstScreen} />
          {session.data == null ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Sign in"
              onPress={() => signIn.mutate({ email: "you@example.com", password: localPassword })}
            />
          ) : null}
        </>
      )}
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

  test("a failed receipt lookup offers another check before asking someone to subscribe", async () => {
    await show(<App />, {
      before: async (client) => {
        client.lapse();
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

describe("signing in while the app is open", () => {
  const { show } = useTestScreen();

  test("#400: keeps the screen mounted while the account is checked, then opens what the check decides", async () => {
    shownMounts = 0;
    const { client } = await show(<KeptApp />, {
      before: (signedIn) => signedIn.signOut(),
    });
    await expect.element(page.getByText("Showing /onboarding, mount 1")).toBeVisible();
    const release = client.holdNext("subscription");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect.poll(async () => (await client.session()) != null).toBe(true);
    await expect.element(page.getByText("Showing /onboarding, mount 1")).toBeVisible();
    release();
    await expect.element(page.getByText("Showing /, mount 1")).toBeVisible();
    expect(shownMounts).toBe(1);
  });
});

function RefreshMedicines() {
  const medicines = useMedicines();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Refresh medicines"
      onPress={() => void medicines.refetch()}
    />
  );
}

describe("the account ending while the app is open", () => {
  const { show } = useTestScreen();

  test("opens the welcome even when a subscription check was still running", async () => {
    const { client } = await show(
      <>
        <App />
        <RefreshMedicines />
      </>,
    );
    await expect.element(page.getByText(/^Today, mount/)).toBeVisible();
    client.subscription = () => new Promise(() => {});
    client.failNext("listMedicines", new CapshugApiError(401, { error: "not_signed_in" }));
    await page.getByRole("button", { name: "Refresh medicines" }).click();
    await expect.element(page.getByText("Opened /onboarding")).toBeVisible();
  });
});

function ImportOverTheApp() {
  const session = useSession();
  const [opened, setOpened] = useState(0);
  if (session.isPending) return null;
  return (
    <>
      <EntryGate
        account={session.data?.account.id}
        verified={session.data?.account.emailVerified === true}
      >
        {({ firstScreen }) => <Text>{`Under the import: ${firstScreen}`}</Text>}
      </EntryGate>
      <ImportRoute key={opened} />
      <Pressable accessibilityRole="button" onPress={() => setOpened((count) => count + 1)}>
        <Text>Open the import again</Text>
      </Pressable>
    </>
  );
}

describe("bringing medicines in from Account with no plan", () => {
  const { show } = useTestScreen();

  test("the screens under the import stay as they were until the person leaves it", async () => {
    const { client } = await show(<ImportOverTheApp />, {
      oldApp: oldCapshugPhones.everyday,
      before: async (client) => client.lapse(),
    });
    await page.getByRole("button", { name: "Not now", exact: true }).click();
    await expect.element(page.getByText("Under the import: /subscribe")).toBeVisible();

    setRouterHistory({ pathname: "/import", canGoBack: true });
    await page.getByRole("button", { name: "Open the import again", exact: true }).click();
    await page.getByRole("button", { name: "Bring them in", exact: true }).click();
    await expect.element(page.getByText("Your medicines are in")).toBeVisible();
    await expect.poll(async () => (await client.listMedicines()).length).toBe(5);
    await expect.element(page.getByText("Under the import: /subscribe")).toBeVisible();

    setRouterHistory({ pathname: "/account" });
    await page.getByRole("button", { name: "Continue", exact: true }).click();
    await expect.element(page.getByText("Under the import: /")).toBeVisible();
  });

  test("the import that opens first still hands over to what comes next", async () => {
    setRouterHistory({ pathname: "/import" });
    await show(<ImportOverTheApp />, {
      oldApp: oldCapshugPhones.everyday,
      before: async (client) => client.lapse(),
    });
    await expect.element(page.getByText("Under the import: /import")).toBeVisible();
    await page.getByRole("button", { name: "Not now", exact: true }).click();
    await expect.element(page.getByText("Under the import: /subscribe")).toBeVisible();
  });
});

function ReturningApp() {
  const session = useSession();
  if (session.isPending) return null;
  return (
    <>
      <EntryGate
        account={session.data?.account.id}
        verified={session.data?.account.emailVerified === true}
      >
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
    await expect.element(page.getByText("Under the import: /import")).not.toBeInTheDocument();
    expect((await client.subscription()).active).toBe(false);
    await expect.element(page.getByText("Under the import: /subscribe")).toBeVisible();
  });

  test("retrying import keeps basic access separate from an unclaimed purchase", async () => {
    setRouterHistory({ pathname: "/import" });
    const { client } = await show(<ReturningApp />, {
      oldApp: oldCapshugPhones.everyday,
      subscribed: false,
      storeHoldsPurchase: true,
    });
    client.failNext("importLegacyData", new TypeError("Network request failed"));
    await page.getByRole("button", { name: "Bring them in" }).click();
    await page.getByRole("button", { name: "Try again" }).click();
    await page.getByRole("button", { name: "Continue" }).click();
    await expect.element(page.getByText("Under the import: /", { exact: true })).toBeVisible();
    expect((await client.subscription()).active).toBe(false);
    expect(await client.legacyImportReceipt()).toMatchObject({ medicinesCount: 5 });
  });

  test("someone who never bought Pro lands on the paywall, like any new account with no plan", async () => {
    setRouterHistory({ pathname: "/import" });
    const { client } = await show(<ReturningApp />, {
      oldApp: oldCapshugPhones.everyday,
      before: async (client) => client.lapse(),
    });
    await page.getByRole("button", { name: "Not now", exact: true }).click();
    await expect.element(page.getByText("Under the import: /subscribe")).toBeVisible();
    expect((await client.subscription()).active).toBe(false);
  });

  test("without the old app's data the store is not asked, so nothing carries over", async () => {
    const { client } = await show(<ReturningApp />, {
      storeHoldsPurchase: true,
      before: async (client) => client.lapse(),
    });
    await expect.element(page.getByText("Under the import: /subscribe")).toBeVisible();
    expect((await client.subscription()).active).toBe(false);
  });
});

async function afterTheImport(client: LocalCapshugClient, phone: DeviceStorage) {
  client.lapse();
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
