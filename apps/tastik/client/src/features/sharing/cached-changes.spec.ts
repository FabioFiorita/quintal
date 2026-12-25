import type { Invitation, ListDetail, Lists, ReceivedInvitation } from "@tastik/contracts";
import { QueryClient, QueryObserver, type MutationOptions } from "@tanstack/react-query";
import { afterEach, describe, expect, test, vi } from "vitest";
import { createLocalTastikClient, type LocalTastikClient } from "../lists/adapters/local.ts";
import { createLocalTastikWorld } from "../lists/adapters/local-world.ts";
import { listQueryOptions } from "../lists/list.ts";
import { listsQueryOptions } from "../lists/lists.ts";
import { cancelInvitationMutationOptions } from "./cancel-invitation.ts";
import { declineInvitationMutationOptions } from "./decline-invitation.ts";
import { leaveListMutationOptions } from "./leave-list.ts";
import { pendingInvitationsQueryOptions } from "./pending-invitations.ts";
import { receivedInvitationsQueryOptions } from "./received-invitations.ts";
import { removeCollaboratorMutationOptions } from "./remove-collaborator.ts";
import { stopSharingMutationOptions } from "./stop-sharing.ts";

const cleanups: (() => void)[] = [];

afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
});

async function sharedGroceries() {
  const world = createLocalTastikWorld();
  const person = (account: string, name: string) =>
    createLocalTastikClient({ world, account, name });
  const ana = person("ana@example.com", "Ana");
  const bea = person("bea@example.com", "Bea");
  const groceries = await ana.createList({ id: ana.newId(), name: "Groceries", kind: "simple" });
  const trip = await ana.createList({ id: ana.newId(), name: "Trip", kind: "simple" });
  const joined = await ana.invite(groceries.id, { email: "bea@example.com" });
  await bea.acceptInvitation(joined.id);
  const asked = await ana.invite(groceries.id, { email: "cora@example.com" });
  const received = await ana.invite(trip.id, { email: "bea@example.com" });
  const beaId = (await bea.session())!.account.id;
  return { ana, bea, beaId, groceries, trip, asked, received };
}

async function watching(client: LocalTastikClient, listId: string, owner: boolean) {
  const queryClient = new QueryClient();
  const queries = {
    lists: listsQueryOptions(client),
    list: listQueryOptions(client, listId),
    pending: pendingInvitationsQueryOptions(client, listId),
    received: receivedInvitationsQueryOptions(client),
  };
  cleanups.push(
    new QueryObserver(queryClient, queries.lists).subscribe(() => undefined),
    new QueryObserver(queryClient, queries.list).subscribe(() => undefined),
    new QueryObserver(queryClient, { ...queries.pending, enabled: owner }).subscribe(
      () => undefined,
    ),
    new QueryObserver(queryClient, queries.received).subscribe(() => undefined),
    () => queryClient.clear(),
  );
  await idle(queryClient);
  const shown = () => ({
    lists: queryClient
      .getQueryData<Lists>(queries.lists.queryKey)!
      .map(({ name, shared }) => `${name}${shared ? " shared" : ""}`),
    members: queryClient
      .getQueryData<ListDetail>(queries.list.queryKey)
      ?.members.map(({ name }) => name),
    pending: queryClient
      .getQueryData<Invitation[]>(queries.pending.queryKey)
      ?.map(({ email }) => email),
    received: queryClient
      .getQueryData<ReceivedInvitation[]>(queries.received.queryKey)!
      .map(({ list }) => list.name),
  });
  return { queryClient, shown };
}

function idle(queryClient: QueryClient) {
  return vi.waitFor(() => {
    expect(queryClient.isMutating()).toBe(0);
    expect(queryClient.isFetching()).toBe(0);
  });
}

function send<Data, Variables, Context>(
  queryClient: QueryClient,
  options: MutationOptions<Data, Error, Variables, Context>,
  variables: Variables,
) {
  return queryClient.getMutationCache().build(queryClient, options).execute(variables);
}

type People = Awaited<ReturnType<typeof sharedGroceries>>;

const removals: {
  name: string;
  as: "ana" | "bea";
  operation:
    | "cancelInvitation"
    | "removeCollaborator"
    | "stopSharing"
    | "leaveList"
    | "declineInvitation";
  run: (queryClient: QueryClient, people: People) => Promise<unknown>;
  shows: object;
}[] = [
  {
    name: "cancelling an invitation",
    as: "ana",
    operation: "cancelInvitation",
    run: (queryClient, { ana, groceries, asked }) =>
      send(queryClient, cancelInvitationMutationOptions(ana), {
        listId: groceries.id,
        invitationId: asked.id,
      }),
    shows: { pending: [], members: ["Ana", "Bea"], lists: ["Trip shared", "Groceries shared"] },
  },
  {
    name: "removing someone from a list",
    as: "ana",
    operation: "removeCollaborator",
    run: (queryClient, { ana, groceries, beaId }) =>
      send(queryClient, removeCollaboratorMutationOptions(ana), {
        listId: groceries.id,
        accountId: beaId,
      }),
    shows: { pending: ["cora@example.com"], members: ["Ana"] },
  },
  {
    name: "stopping sharing",
    as: "ana",
    operation: "stopSharing",
    run: (queryClient, { ana, groceries }) =>
      send(queryClient, stopSharingMutationOptions(ana), groceries.id),
    shows: { pending: [], members: ["Ana"], lists: ["Trip shared", "Groceries"] },
  },
  {
    name: "leaving a list",
    as: "bea",
    operation: "leaveList",
    run: (queryClient, { bea, groceries }) =>
      send(queryClient, leaveListMutationOptions(bea), groceries.id),
    shows: { lists: [] },
  },
  {
    name: "declining an invitation",
    as: "bea",
    operation: "declineInvitation",
    run: (queryClient, { bea, received }) =>
      send(queryClient, declineInvitationMutationOptions(bea), received.id),
    shows: { received: [], lists: ["Groceries shared"] },
  },
];

describe.each(removals)("$name", ({ as, operation, run, shows }) => {
  test("goes back when the server refuses it", async () => {
    const people = await sharedGroceries();
    const { queryClient, shown } = await watching(people[as], people.groceries.id, as === "ana");
    const before = shown();
    const refusal = Promise.withResolvers<never>();
    vi.spyOn(people[as], operation).mockImplementationOnce(() => refusal.promise);
    const sending = run(queryClient, people);
    await vi.waitFor(() => expect(shown()).toMatchObject(shows));

    refusal.reject(new Error("The connection dropped."));
    await expect(sending).rejects.toThrow("The connection dropped.");
    expect(shown()).toEqual(before);
    await idle(queryClient);
    expect(shown()).toEqual(before);
  });
});

test("two quick cancellations never bring the first one back", async () => {
  const { ana, groceries, asked } = await sharedGroceries();
  const dan = await ana.invite(groceries.id, { email: "dan@example.com" });
  const { queryClient, shown } = await watching(ana, groceries.id, true);
  const seen: (string[] | undefined)[] = [];
  const stopLooking = queryClient.getQueryCache().subscribe(() => seen.push(shown().pending));
  const cancel = (invitationId: string) =>
    send(queryClient, cancelInvitationMutationOptions(ana), {
      listId: groceries.id,
      invitationId,
    });
  const first = cancel(asked.id);
  await vi.waitFor(() => expect(shown().pending).toEqual(["dan@example.com"]));
  const answer = ana.holdNext("cancelInvitation");
  const second = cancel(dan.id);
  await first;
  await vi.waitFor(() => expect(shown().pending).toEqual([]));
  const sinceBoth = seen.length;
  answer();
  await second;
  await idle(queryClient);
  stopLooking();
  expect(seen.slice(sinceBoth).every((pending) => pending?.length === 0)).toBe(true);
});
