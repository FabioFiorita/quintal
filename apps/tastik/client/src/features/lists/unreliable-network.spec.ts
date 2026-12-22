import { createTestApp } from "@tastik/server/testing";
import type { ListDetail, Lists } from "@tastik/contracts";
import {
  connectionChange,
  story,
  storyBatches,
  storyWorld,
  unreliableNetwork,
  type Connection,
  type Moment,
} from "@quintal/api/client/testing";
import { memorySessionStore } from "@quintal/auth/client";
import { focusManager, QueryObserver, type MutationOptions } from "@tanstack/react-query";
import * as fc from "fast-check";
import { expect, test } from "vitest";
import { TastikApiError } from "../../errors.ts";
import { sessionQueryOptions } from "../account/session.ts";
import { keepOffline } from "../offline/persist.ts";
import { createTastikQueryClient } from "../offline/query-client.ts";
import { memoryOfflineStorage } from "../offline/testing.ts";
import { createTastikClient } from "./adapters/http.ts";
import { bulkItemsMutationOptions } from "./bulk-items.ts";
import { createItemMutationOptions } from "./create-item.ts";
import { deleteItemMutationOptions } from "./delete-item.ts";
import { listQueryOptions } from "./list.ts";
import { listsQueryOptions } from "./lists.ts";
import { moveItemMutationOptions } from "./move-item.ts";
import { updateItemMutationOptions } from "./update-item.ts";

const start = new Date("2026-12-04T11:05:00.000Z");
const anaSession = memorySessionStore();
const beaSession = memorySessionStore();
const ana = { email: "ana@example.com", password: "correct horse battery" };
const bea = { email: "bea@example.com", password: "correct horse battery" };

const world = storyWorld(
  start,
  (now) => createTestApp({ now }),
  async (server) => {
    await connectClient(world.reachServer).signUp(ana);
    await connectClient(world.reachServer, beaSession).signUp(bea);
    for (const { email } of [ana, bea]) {
      await server.fetch(server.lastEmail(email, "verify_email")?.link ?? "");
    }
  },
);

function connectClient(fetch: typeof globalThis.fetch, session = anaSession) {
  return createTastikClient("http://tastik.test", {
    fetch,
    session,
    newId: () => crypto.randomUUID(),
    openLiveSocket: () => ({ close: () => undefined }),
  });
}

type Step =
  | { do: "add" | "complete_all" | "reopen" | "look_again" }
  | { do: "tick" | "rename" | "delete"; pick: number }
  | { do: "move"; pick: number; before: number }
  | { do: "connect"; to: Connection }
  | { do: "bea_adds" }
  | { do: "bea_ticks" | "bea_renames" | "bea_deletes"; pick: number };

const pick = fc.nat(5);
const onThisPhone: fc.Arbitrary<Step>[] = [
  fc.record({ do: fc.constantFrom("tick", "tick", "tick", "rename", "delete"), pick }),
  fc.record({ do: fc.constantFrom("add", "add", "complete_all", "reopen", "look_again") }),
  fc.record({ do: fc.constant("move" as const), pick, before: pick }),
  connectionChange,
];
const byBea: fc.Arbitrary<Step>[] = [
  fc.record({ do: fc.constantFrom("bea_ticks", "bea_renames", "bea_deletes"), pick }),
  fc.record({ do: fc.constant("bea_adds" as const) }),
];

function summary(detail: ListDetail | undefined, lists: Lists | undefined) {
  return {
    items: detail?.items.map((item) => ({
      id: item.id,
      name: item.name,
      done: item.kind === "simple" && item.done,
      version: item.version,
    })),
    itemCount: detail?.itemCount,
    doneCount: detail?.doneCount,
    lists: lists?.map(({ name, itemCount, doneCount }) => ({ name, itemCount, doneCount })),
  };
}

async function openPhone(
  listId: string,
  network: ReturnType<typeof unreliableNetwork>,
  storage: ReturnType<typeof memoryOfflineStorage>,
) {
  const line = network.phone();
  const client = connectClient(line.fetch);
  const queryClient = createTastikQueryClient(client);
  queryClient.mount();
  const restored = keepOffline(queryClient, storage, { throttleTime: 100 });
  await world.elapse(10);
  const watched = [
    new QueryObserver(queryClient, sessionQueryOptions(client)).subscribe(() => {}),
    new QueryObserver(queryClient, listsQueryOptions(client)).subscribe(() => {}),
    new QueryObserver(queryClient, listQueryOptions(client, listId)).subscribe(() => {}),
  ];
  const list = () => queryClient.getQueryData(listQueryOptions(client, listId).queryKey);
  return {
    client,
    queryClient,
    list,
    shown: () => summary(list(), queryClient.getQueryData(listsQueryOptions(client).queryKey)),
    run<Data, Variables, Context>(
      options: MutationOptions<Data, Error, Variables, Context>,
      variables: Variables,
    ) {
      return queryClient.getMutationCache().build(queryClient, options).execute(variables);
    },
    async close() {
      line.kill();
      for (const stop of watched) stop();
      queryClient.unmount();
      void restored.then((stop) => stop());
      await world.serverIdle();
    },
  };
}

type Fact = `${string}.${"done" | "name" | "exists"}`;

function rememberer() {
  const facts = new Map<Fact, { value: unknown }>();
  return {
    facts,
    queued(fact: Fact, value: unknown, sending: Promise<unknown>) {
      const meant = { value };
      facts.set(fact, meant);
      sending.catch(() => (meant.value = undefined));
    },
    sentNow(fact: Fact, value: unknown, sending: Promise<unknown>) {
      const meant = { value: undefined as unknown };
      facts.set(fact, meant);
      sending.then(
        () => (meant.value = value),
        () => undefined,
      );
    },
  };
}

async function live(moments: readonly Moment<Step>[]) {
  world.restart();
  const direct = connectClient(world.reachServer);
  const friend = connectClient(world.reachServer, beaSession);
  for (const { id } of await direct.listLists()) await direct.deleteList(id);
  const { id: listId } = await direct.createList({
    id: direct.newId(),
    name: "Feira",
    kind: "simple",
  });
  for (const name of ["Arroz", "Feijão", "Café"]) {
    await direct.createItem(listId, { id: direct.newId(), name });
  }
  const invitation = await direct.invite(listId, { email: bea.email });
  await friend.acceptInvitation(invitation.id);

  const network = unreliableNetwork(world.reachServer);
  network.connect("online");
  const storage = memoryOfflineStorage();
  let phone = await openPhone(listId, network, storage);
  await world.settled(phone.queryClient);

  const conflicts: string[] = [];
  const remember = rememberer();
  let named = 0;

  function send<Data, Variables, Context>(
    step: string,
    options: MutationOptions<Data, Error, Variables, Context>,
    variables: Variables,
  ) {
    const sending = phone.run(options, variables);
    sending.catch((error: unknown) => {
      if (error instanceof TastikApiError && error.status === 409) conflicts.push(step);
    });
    return sending;
  }

  async function act(step: Step) {
    const items = phone.list()?.items ?? [];
    const item = "pick" in step ? items[step.pick % items.length] : undefined;
    const { client } = phone;
    named += 1;
    switch (step.do) {
      case "add": {
        const id = client.newId();
        const added = send("add", createItemMutationOptions(client), {
          listId,
          item: { id, name: `Item ${named}` },
        });
        remember.queued(`${id}.exists`, true, added);
        return;
      }
      case "tick": {
        if (item?.kind !== "simple") return;
        const done = !item.done;
        const ticked = send("tick", updateItemMutationOptions(client), {
          listId,
          itemId: item.id,
          changes: { done },
        });
        remember.queued(`${item.id}.done`, done, ticked);
        return;
      }
      case "rename": {
        if (!item) return;
        const name = `Nome ${named}`;
        const renamed = send("rename", updateItemMutationOptions(client), {
          listId,
          itemId: item.id,
          changes: { name, version: item.version },
        });
        remember.sentNow(`${item.id}.name`, name, renamed);
        return;
      }
      case "delete": {
        if (!item) return;
        const removed = send("delete", deleteItemMutationOptions(client), {
          listId,
          itemId: item.id,
        });
        remember.sentNow(`${item.id}.exists`, false, removed);
        return;
      }
      case "move": {
        const before = items[step.before % items.length];
        if (!item || before?.id === item.id) return;
        send("move", moveItemMutationOptions(client), {
          listId,
          itemId: item.id,
          move: { before: before?.id ?? null },
        }).catch(() => undefined);
        return;
      }
      case "complete_all": {
        const completed = send("complete_all", bulkItemsMutationOptions(client), {
          listId,
          change: { action: "complete" },
        });
        for (const { id } of items) remember.sentNow(`${id}.done`, true, completed);
        completed.catch(() => undefined);
        return;
      }
      case "reopen":
        await world.elapse(500);
        await phone.close();
        phone = await openPhone(listId, network, storage);
        return;
      case "look_again":
        focusManager.setFocused(false);
        focusManager.setFocused(true);
        return;
      case "connect":
        network.connect(step.to);
        return;
      case "bea_adds":
        await friend.createItem(listId, { id: friend.newId(), name: `Bea ${named}` });
        return;
      case "bea_ticks":
        if (item?.kind !== "simple") return;
        await friend.updateItem(listId, item.id, { done: !item.done }).catch(() => undefined);
        return;
      case "bea_renames":
        if (!item) return;
        await friend
          .updateItem(listId, item.id, { name: `Bea ${named}`, version: item.version })
          .catch(() => undefined);
        return;
      case "bea_deletes":
        if (item) await friend.deleteItem(listId, item.id).catch(() => undefined);
        return;
    }
  }

  for (const { step, trips, wait } of moments) {
    network.plan(trips);
    await act(step);
    await world.elapse(wait);
  }

  network.plan([]);
  network.connect("online");
  await world.settled(phone.queryClient);
  void phone.queryClient.refetchQueries({ predicate: ({ state }) => state.status === "error" });
  await world.settled(phone.queryClient);
  const shown = phone.shown();
  void phone.queryClient.invalidateQueries();
  await world.settled(phone.queryClient);
  const refreshed = phone.shown();
  const saved = summary(await direct.getList(listId), await direct.listLists());
  await phone.close();
  return { shown, refreshed, saved, conflicts, facts: remember.facts };
}

test.each(storyBatches)(
  "alone on a bad connection, the list ends up as the server saved it and as the person left it %o",
  async (batch) => {
    await fc.assert(
      fc.asyncProperty(story(...onThisPhone), async (moments) => {
        const { shown, saved, conflicts, facts } = await live(moments);
        expect(conflicts).toEqual([]);
        expect(shown).toEqual(saved);
        for (const [fact, { value }] of facts) {
          const [id, field] = fact.split(".") as [string, "done" | "name" | "exists"];
          const item = saved.items!.find((entry) => entry.id === id);
          if (value === undefined) continue;
          if (field !== "exists") expect(item?.[field] ?? value, fact).toBe(value);
          else if (facts.get(fact)!.value === false) expect(item, fact).toBeUndefined();
          else expect(item, fact).toBeDefined();
        }
      }),
      batch,
    );
  },
);

test.each(storyBatches)(
  "with another person changing the same list, opening the app again shows what the server saved %o",
  async (batch) => {
    await fc.assert(
      fc.asyncProperty(story(...onThisPhone, ...byBea), async (moments) => {
        const { refreshed, saved } = await live(moments);
        expect(refreshed).toEqual(saved);
      }),
      batch,
    );
  },
);
