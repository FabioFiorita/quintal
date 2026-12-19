import {
  TastikApiError,
  useAcceptInvitation,
  useLists,
  useReceivedInvitations,
  useSession,
  useSignIn,
  useSubscription,
} from "@tastik/client";
import { localPassword } from "@quintal/auth/client/local";
import { createLocalTastikClient, createLocalTastikWorld } from "@tastik/client/local";
import { useState } from "react";
import { Pressable, Text } from "react-native";
import { beforeEach, describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { useTestScreen } from "../../testing/screen.tsx";
import { EntryGate } from "./entry-gate.tsx";

type LocalTastikClient = ReturnType<typeof createLocalTastikClient>;

let listsMounts = 0;

function Lists() {
  const [mount] = useState(() => (listsMounts += 1));
  const subscription = useSubscription();
  const lists = useLists();
  const failedReads = subscription.errorUpdateCount + lists.errorUpdateCount;
  return <Text>{`Lists, mount ${mount}, ${failedReads} failed reads`}</Text>;
}

function App() {
  const session = useSession();
  if (session.isPending) return null;
  return (
    <EntryGate
      signedIn={session.data != null}
      verified={session.data?.account.emailVerified === true}
    >
      {({ firstScreen }) =>
        firstScreen === "/" ? <Lists /> : <Text>{`Opened ${firstScreen}`}</Text>
      }
    </EntryGate>
  );
}

const openedElsewhere: string[] = [];

function InvitedLists() {
  const lists = useLists();
  const invitations = useReceivedInvitations();
  const acceptance = useAcceptInvitation();
  const [invitation] = invitations.data ?? [];
  return (
    <>
      <Text>{`Lists: ${(lists.data ?? []).map((list) => list.name).join(", ")}`}</Text>
      {invitation ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Accept ${invitation.list.name}`}
          onPress={() => acceptance.mutate(invitation.id)}
        />
      ) : (
        <Text>No invitations</Text>
      )}
    </>
  );
}

function InvitedApp() {
  const session = useSession();
  if (session.isPending) return null;
  return (
    <EntryGate
      signedIn={session.data != null}
      verified={session.data?.account.emailVerified === true}
    >
      {({ firstScreen }) => {
        if (firstScreen === "/") return <InvitedLists />;
        openedElsewhere.push(firstScreen);
        return <Text>{`Opened ${firstScreen}`}</Text>;
      }}
    </EntryGate>
  );
}

const opened: string[] = [];

function SignInButton() {
  const signIn = useSignIn();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Sign in"
      onPress={() => signIn.mutate({ email: "you@example.com", password: localPassword })}
    />
  );
}

function SigningInApp() {
  const session = useSession();
  if (session.isPending) return null;
  return (
    <EntryGate
      signedIn={session.data != null}
      verified={session.data?.account.emailVerified === true}
    >
      {({ firstScreen }) => {
        opened.push(firstScreen);
        return (
          <>
            <Text>{`Opened ${firstScreen}`}</Text>
            {session.data == null ? <SignInButton /> : null}
          </>
        );
      }}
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
  if (session.isPending) return null;
  return (
    <EntryGate
      signedIn={session.data != null}
      verified={session.data?.account.emailVerified === true}
    >
      {({ firstScreen }) => (
        <>
          <Shown firstScreen={firstScreen} />
          {session.data == null ? <SignInButton /> : null}
        </>
      )}
    </EntryGate>
  );
}

function outage(client: LocalTastikClient, operation: "subscription" | "listLists") {
  const calls = { count: 0 };
  let answerFirst = () => {};
  const firstAnswered = new Promise<void>((done) => {
    answerFirst = done;
  });
  client[operation] = async () => {
    calls.count += 1;
    if (calls.count === 1) await firstAnswered;
    throw new TastikApiError(503, { error: "subscription_check_failed" });
  };
  return { calls, answerFirst };
}

describe("opening the app while the server can't answer", () => {
  const { show } = useTestScreen();

  beforeEach(() => {
    listsMounts = 0;
  });

  test("a subscription check that keeps failing shows the spinner once, then opens Lists and stays there", async () => {
    let subscription = { calls: { count: 0 }, answerFirst: () => {} };
    await show(<App />, {
      before: async (client) => {
        subscription = outage(client, "subscription");
      },
    });
    await expect.element(page.getByLabelText("Tastik")).toBeInTheDocument();
    subscription.answerFirst();
    await expect.element(page.getByText("Lists, mount 1, 2 failed reads")).toBeVisible();
    expect(subscription.calls.count).toBe(2);
    expect(listsMounts).toBe(1);
    await expect.element(page.getByLabelText("Tastik")).not.toBeInTheDocument();
    await expect.element(page.getByText("Opened /subscribe")).not.toBeInTheDocument();
  });

  test("an account without a subscription whose lists keep failing opens Lists instead of the paywall", async () => {
    let lists = { calls: { count: 0 }, answerFirst: () => {} };
    await show(<App />, {
      subscribed: false,
      before: async (client) => {
        lists = outage(client, "listLists");
      },
    });
    await expect.element(page.getByLabelText("Tastik")).toBeInTheDocument();
    lists.answerFirst();
    await expect.element(page.getByText("Lists, mount 1, 2 failed reads")).toBeVisible();
    expect(lists.calls.count).toBe(2);
    expect(listsMounts).toBe(1);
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

  test("ONB-1: an account made in this device's first run reopens the first run to confirm its email, without checking the subscription", async () => {
    let subscription = { calls: { count: 0 }, answerFirst: () => {} };
    await show(<App />, {
      onboardingLeftAt: { step: "save_list", answers: { lists_most: ["packing"] } },
      before: async (client) => {
        await client.signUp({ email: "ana@example.com", password: "correct horse battery" });
        subscription = outage(client, "subscription");
      },
    });
    await expect.element(page.getByText("Opened /welcome")).toBeVisible();
    await expect.element(page.getByText("Opened /verify-email")).not.toBeInTheDocument();
    expect(subscription.calls.count).toBe(0);
  });
});

describe("opening the app with an invitation and no subscription", () => {
  const { show } = useTestScreen();

  test("SHR-14: an account with no lists of its own and a pending invitation opens Lists, not onboarding or the paywall", async () => {
    const world = createLocalTastikWorld();
    const ana = createLocalTastikClient({ world, account: "ana@example.com", name: "Ana" });
    const groceries = await ana.createList({ id: ana.newId(), name: "Groceries", kind: "simple" });
    await ana.invite(groceries.id, { email: "you@example.com" });
    await show(<App />, { world, subscribed: false });
    await expect.element(page.getByText("Lists, mount 1, 0 failed reads")).toBeVisible();
    await expect.element(page.getByText("Opened /welcome")).not.toBeInTheDocument();
    await expect.element(page.getByText("Opened /subscribe")).not.toBeInTheDocument();
  });

  test("SHR-14: accepting the only invitation keeps Lists open while the lists reload", async () => {
    const world = createLocalTastikWorld();
    const ana = createLocalTastikClient({ world, account: "ana@example.com", name: "Ana" });
    const groceries = await ana.createList({ id: ana.newId(), name: "Groceries", kind: "simple" });
    await ana.invite(groceries.id, { email: "you@example.com" });
    const { client } = await show(<InvitedApp />, { world, subscribed: false });
    await expect.element(page.getByText("Lists: ")).toBeVisible();
    const releaseLists = client.holdNext("listLists");
    await page.getByRole("button", { name: "Accept Groceries" }).click();
    await expect.element(page.getByText("No invitations")).toBeVisible();
    releaseLists();
    await expect.element(page.getByText("Lists: Groceries")).toBeVisible();
    expect(openedElsewhere).toEqual([]);
  });

  test("ONB-1: the same account without the invitation opens the paywall", async () => {
    await show(<App />, { subscribed: false });
    await expect.element(page.getByText("Opened /subscribe")).toBeVisible();
  });

  test("ONB-1: the same account picks the first run up where this device left it at the account step", async () => {
    await show(<App />, {
      subscribed: false,
      onboardingLeftAt: { step: "save_list", answers: { lists_most: ["packing"] } },
    });
    await expect.element(page.getByText("Opened /welcome")).toBeVisible();
  });

  test("ONB-1: signing in at the account step reopens the welcome where the first run left it, not Lists", async () => {
    opened.length = 0;
    await show(<SigningInApp />, {
      signedOut: true,
      subscribed: false,
      onboardingLeftAt: { step: "save_list", answers: { lists_most: ["packing"] } },
    });
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect.element(page.getByText("Opened /welcome")).toBeVisible();
    expect(opened).not.toContain("/");
  });

  test("ONB-1: signed out, the app opens on the welcome", async () => {
    await show(<App />, { signedOut: true });
    await expect.element(page.getByText("Opened /welcome")).toBeVisible();
  });
});

function RefreshLists() {
  const lists = useLists();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Refresh lists"
      onPress={() => void lists.refetch()}
    />
  );
}

describe("the account ending while the app is open", () => {
  const { show } = useTestScreen();

  test("opens the welcome even when a subscription check was still running", async () => {
    const { client } = await show(
      <>
        <App />
        <RefreshLists />
      </>,
    );
    await expect.element(page.getByText(/^Lists, mount/)).toBeVisible();
    client.subscription = () => new Promise(() => {});
    client.failNext("listLists", new TastikApiError(401, { error: "not_signed_in" }));
    await page.getByRole("button", { name: "Refresh lists" }).click();
    await expect.element(page.getByText("Opened /welcome")).toBeVisible();
  });
});

describe("signing in while the app is open", () => {
  const { show } = useTestScreen();

  test("#400: keeps the screen mounted while the account is checked, then opens what the check decides", async () => {
    shownMounts = 0;
    const { client } = await show(<KeptApp />, { signedOut: true });
    await expect.element(page.getByText("Showing /welcome, mount 1")).toBeVisible();
    const release = client.holdNext("subscription");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect.poll(async () => (await client.session()) != null).toBe(true);
    await expect.element(page.getByText("Showing /welcome, mount 1")).toBeVisible();
    release();
    await expect.element(page.getByText("Showing /, mount 1")).toBeVisible();
    expect(shownMounts).toBe(1);
  });
});
