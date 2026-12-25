import { memoryOfflineStorage } from "@quintal/api/client/testing";
import type { AccountOperation } from "@quintal/auth/client";
import { localAccount, localPassword } from "@quintal/auth/client/local";
import {
  mutationOptions,
  onlineManager,
  QueryObserver,
  type QueryKey,
} from "@tanstack/react-query";
import { afterEach, expect, test, vi } from "vitest";
import { z } from "zod";
import { localSubscription } from "./local.ts";
import { productClient, type ProductClient } from "./product.ts";

interface NotesClient extends ProductClient {
  notes(): Promise<string[]>;
  addNote(note: string): Promise<string[]>;
}

const {
  accountProduct,
  ApiError,
  failures,
  offline,
  OfflineError,
  query,
  refreshSubscriptionMutationOptions,
  sessionKey,
  sessionQueryOptions,
  signOutMutationOptions,
  subscriptionQueryOptions,
} = productClient<NotesClient, { readonly error: string }>()({
  name: "Notes",
  appPath: "/app",
  offlineQueries: {
    notes: { all: z.array(z.string().max(20)), each: z.string() },
    drafts: null,
  },
});

const [notesQueryOptions] = query(["notes", "notes"], (client) => client.notes());
const addNoteChange = { mutationKey: ["notes", "add"], scope: { id: "notes" } } as const;

const { createQueryClient, keepOffline } = offline([
  { change: addNoteChange, variables: z.string(), options: addNoteMutationOptions },
]);

function addNoteMutationOptions(client: NotesClient) {
  return mutationOptions({
    ...addNoteChange,
    mutationFn: (note: string) => client.addNote(note),
  });
}

function signedIn() {
  const stored = ["Passport"];
  const failNext = new Map<string, Error>();
  const runNext = async (operation: AccountOperation | keyof NotesClient) => {
    const failure = failNext.get(operation);
    failNext.delete(operation);
    if (failure) throw failure;
  };
  const accounts = localAccount(
    { account: "ana@example.com" },
    { ...accountProduct, origin: "http://notes.local" },
    runNext,
  );
  const plan = localSubscription(
    { subscribed: false },
    {
      refused: (status, code) => new ApiError(status, { error: code }),
      runNext,
      requireAccount: () => {},
    },
  );
  const onlySignedIn = async () => {
    if ((await accounts.methods.session()) === null) {
      throw failures.refused(401, { error: "not_signed_in" });
    }
  };
  const client: NotesClient = {
    ...accounts.methods,
    ...plan.methods,
    newId: () => crypto.randomUUID(),
    notes: async () => {
      await runNext("notes");
      await onlySignedIn();
      return [...stored];
    },
    addNote: async (note) => {
      await runNext("addNote");
      stored.push(note);
      return [...stored];
    },
  };
  return { client, failNext, plan, stored };
}

const notesKey = ["notes", "notes"] as const;

type Device = ReturnType<typeof createQueryClient>;

function run<Variables>(device: Device, options: object, variables: Variables) {
  return device.getMutationCache().build(device, options).execute(variables);
}

function savedKeys(storage: ReturnType<typeof memoryOfflineStorage>): QueryKey[] {
  return storage.saved()?.clientState.queries.map(({ queryKey }) => queryKey) ?? [];
}

async function savedNotes(client: NotesClient, throttleTime = 0) {
  const storage = memoryOfflineStorage("notes");
  const device = createQueryClient(client);
  await device.query(sessionQueryOptions(client));
  await device.query(notesQueryOptions(client));
  const stop = await keepOffline(device, storage, { throttleTime });
  await device.refetchQueries();
  await vi.waitFor(() => expect(savedKeys(storage)).toHaveLength(2), { timeout: 3000 });
  return { storage, device, stop };
}

async function reopened(client: NotesClient, storage: ReturnType<typeof memoryOfflineStorage>) {
  const device = createQueryClient(client);
  const stop = await keepOffline(device, storage, { throttleTime: 0 });
  stop();
  return device;
}

afterEach(() => onlineManager.setOnline(true));

test("a change that may wait stays on the phone offline and is sent later; any other is refused", async () => {
  const { client, stored } = signedIn();
  const { storage, device, stop } = await savedNotes(client);
  onlineManager.setOnline(false);
  await expect(
    run(device, { mutationKey: ["notes", "rename"], mutationFn: async () => {} }, "Visa"),
  ).rejects.toBeInstanceOf(OfflineError);
  void run(device, addNoteMutationOptions(client), "Visa").catch(() => undefined);
  await vi.waitFor(() => expect(storage.saved()?.clientState.mutations).toHaveLength(1));
  stop();
  device.clear();

  onlineManager.setOnline(true);
  const later = await reopened(client, storage);
  await vi.waitFor(() => expect(later.isMutating()).toBe(0));
  expect(stored).toEqual(["Passport", "Visa"]);
});

test("restores only what the product keeps and what still matches its shape", async () => {
  const { client } = signedIn();
  const { storage, stop } = await savedNotes(client);
  stop();
  const saved = storage.saved()!;
  const [example] = saved.clientState.queries;
  const kept = (queryKey: QueryKey, data: unknown) => ({
    ...example!,
    queryKey,
    queryHash: JSON.stringify(queryKey),
    state: { ...example!.state, data },
  });
  const waiting = (mutationKey: QueryKey, variables: unknown) => ({
    mutationKey,
    state: { status: "pending", isPaused: true, variables },
  });
  storage.save({
    ...saved,
    clientState: {
      queries: [
        saved.clientState.queries.find(({ queryKey }) => queryKey[1] === "session"),
        kept(["notes", "notes"], ["A note longer than the contract allows"]),
        kept(["notes", "notes", "1"], "Passport"),
        kept(["notes", "notes", "1", "history"], "Passport"),
        kept(["notes", "drafts"], "Passport"),
        kept(["other", "notes", "1"], "Passport"),
      ],
      mutations: [waiting(["notes", "add"], 7), waiting(["notes", "rename"], "Visa")],
    },
  });
  onlineManager.setOnline(false);
  const device = await reopened(client, storage);
  expect(
    device
      .getQueryCache()
      .getAll()
      .map(({ queryKey }) => queryKey),
  ).toEqual([sessionKey, ["notes", "notes", "1"]]);
  expect(device.getMutationCache().getAll()).toEqual([]);
});

test("signing out wipes the copy on the device at once and drops the changes still waiting", async () => {
  const { client, stored } = signedIn();
  const { storage, device, stop } = await savedNotes(client, 1000);
  onlineManager.setOnline(false);
  void run(device, addNoteMutationOptions(client), "Visa").catch(() => undefined);
  await expect(run(device, signOutMutationOptions(client), undefined)).rejects.toBeInstanceOf(
    OfflineError,
  );
  expect(savedKeys(storage)).toEqual([]);
  expect(device.getMutationCache().findAll({ mutationKey: ["notes", "add"] })).toEqual([]);
  expect(device.getQueryData(notesKey)).toBeUndefined();
  expect(stored).toEqual(["Passport"]);
  stop();
});

test.each(["notes", "addNote"] as const)(
  "when the server refuses %s because nobody is signed in, the notes and the copy on the device go",
  async (operation) => {
    const { client, failNext } = signedIn();
    const { storage, device, stop } = await savedNotes(client);
    failNext.set(operation, failures.refused(401, { error: "not_signed_in" }));
    await expect(
      operation === "notes"
        ? device.query({ ...notesQueryOptions(client), staleTime: 0 })
        : run(device, addNoteMutationOptions(client), "Visa"),
    ).rejects.toBeInstanceOf(ApiError);
    expect(device.getQueryData(sessionKey)).toBeNull();
    expect(device.getQueryData(notesKey)).toBeUndefined();
    await vi.waitFor(() => expect(savedKeys(storage)).toEqual([sessionKey]));
    stop();
  },
);

test.each([
  ["a server error", 503, "not_signed_in"],
  ["any other refusal", 429, "too_many_requests"],
])("%s is not taken for being signed out", async (_name, status, error) => {
  const { client, failNext } = signedIn();
  const { device, stop } = await savedNotes(client);
  failNext.set("notes", failures.refused(status, { error }));
  await expect(
    device.query({ ...notesQueryOptions(client), staleTime: 0, retry: false }),
  ).rejects.toThrow(error);
  expect(device.getQueryData(sessionKey)).not.toBeNull();
  expect(device.getQueryData(notesKey)).toEqual(["Passport"]);
  stop();
});

test("a copy saved for someone the server no longer has signed in opens no notes", async () => {
  const { client } = signedIn();
  const { storage, stop } = await savedNotes(client);
  stop();
  await client.signOut();
  const device = await reopened(client, storage);
  expect(device.getQueryData(sessionKey)).toBeNull();
  expect(device.getQueryData(notesKey)).toBeUndefined();
});

test("a copy saved with nobody signed in restores no notes, and picks up a session made elsewhere", async () => {
  const { client } = signedIn();
  const { storage, stop } = await savedNotes(client);
  stop();
  const saved = storage.saved()!;
  storage.save({
    ...saved,
    clientState: {
      ...saved.clientState,
      queries: saved.clientState.queries.map((kept) =>
        kept.queryKey[1] === "session" ? { ...kept, state: { ...kept.state, data: null } } : kept,
      ),
    },
  });
  onlineManager.setOnline(false);
  const offlineDevice = await reopened(client, storage);
  expect(offlineDevice.getQueryData(sessionKey)).toBeNull();
  expect(offlineDevice.getQueryData(notesKey)).toBeUndefined();

  onlineManager.setOnline(true);
  await client.signIn({ email: "ana@example.com", password: localPassword });
  const device = await reopened(client, storage);
  expect(device.getQueryData(sessionKey)).toMatchObject({ account: { email: "ana@example.com" } });
});

test("a session check that fails to connect keeps the notes for the next launch", async () => {
  const { client, failNext } = signedIn();
  const { storage, stop } = await savedNotes(client);
  stop();
  failNext.set("session", new TypeError("Failed to fetch"));
  await reopened(client, storage);
  onlineManager.setOnline(false);
  const device = await reopened(client, storage);
  expect(device.getQueryData(notesKey)).toEqual(["Passport"]);
});

test("after a purchase, refreshing the subscription marks the account subscribed and loads the screen again", async () => {
  const { client, plan } = signedIn();
  const device = createQueryClient(client);
  const screen = new QueryObserver(device, notesQueryOptions(client));
  const stop = screen.subscribe(() => {});
  await vi.waitFor(() => expect(screen.getCurrentResult().data).toEqual(["Passport"]));
  const loads = device.getQueryState(notesKey)?.dataUpdateCount ?? 0;

  plan.subscribe();
  await run(device, refreshSubscriptionMutationOptions(client), undefined);
  expect(device.getQueryData(subscriptionQueryOptions(client).queryKey)).toEqual({
    active: true,
    expiresAt: null,
  });
  await vi.waitFor(() => expect(device.getQueryState(notesKey)?.dataUpdateCount).toBe(loads + 1));
  stop();
});
