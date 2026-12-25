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
    <EntryGate account={session.data?.account}>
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
    <EntryGate account={session.data?.account}>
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
    <EntryGate account={session.data?.account}>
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

  test.each(["subscription", "listLists"] as const)(
    "a %s request that keeps failing shows the spinner once, then opens Lists and stays there",
    async (operation) => {
      let request = { calls: { count: 0 }, answerFirst: () => {} };
      await show(<App />, {
        subscribed: operation === "subscription",
        before: async (client) => {
          request = outage(client, operation);
        },
      });
      await expect.element(page.getByLabelText("Tastik")).toBeInTheDocument();
      request.answerFirst();
      await expect.element(page.getByText("Lists, mount 1, 2 failed reads")).toBeVisible();
      expect(request.calls.count).toBe(2);
      expect(listsMounts).toBe(1);
      await expect.element(page.getByLabelText("Tastik")).not.toBeInTheDocument();
    },
  );
});

describe("opening the app with an invitation and no subscription", () => {
  const { show } = useTestScreen();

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
});
