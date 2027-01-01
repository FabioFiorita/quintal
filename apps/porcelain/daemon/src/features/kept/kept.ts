import { openAsBlob } from "node:fs";
import type { KeepTopic, ListedTopic, ReviewPart } from "@porcelain/contracts";
import { DaemonError } from "../../errors.ts";
import { joined } from "../../joined.ts";
import { createScheduler } from "../../scheduler.ts";
import { sixAtATime } from "../../six-at-a-time.ts";
import type { Store, Unsent } from "../../store.ts";
import type { Account } from "../account/account.ts";
import { isRefused, type Cloud } from "../account/cloud.ts";

const seconds = 1000;
const mostPerRequest = 1_000_000;

export type Kept = ReturnType<typeof keepWithAccount>;

function inRequests(parts: readonly ReviewPart[]) {
  const requests: ReviewPart[][] = [[]];
  let size = 0;
  for (const part of parts) {
    const own = JSON.stringify(part).length;
    if (size > 0 && size + own > mostPerRequest) {
      requests.push([]);
      size = 0;
    }
    requests.at(-1)?.push(part);
    size += own;
  }
  return requests;
}

const pauses = { load: 10 * seconds, send: 15 * seconds };

export function keepWithAccount({
  store,
  account,
  listed,
  onLoaded,
}: {
  store: Store;
  account: Account;
  listed: (topicId: string) => ListedTopic;
  onLoaded: () => Promise<void>;
}) {
  const scheduler = createScheduler();
  let loadedFor: unknown;
  let sending = Promise.resolve();
  let cancelRetry = () => {};

  async function load() {
    const link = account.current();
    try {
      const { kept, partsOf } = await account.ask(async (cloud, secret) => {
        await cloud.introduce(secret, store.machineId);
        const reviews = await cloud.reviews(secret);
        const parts = new Map<string, ReviewPart[]>();
        await sixAtATime(reviews.topics, async ({ id }) => {
          parts.set(id, (await cloud.parts(secret, id)).parts);
        });
        return { kept: reviews, partsOf: parts };
      });
      if (account.current() !== link) throw new DaemonError("not_linked");
      store.load(kept, partsOf);
      loadedFor = link;
    } catch (error) {
      if (error instanceof DaemonError) throw error;
      console.error("The account server refused to give the reviews", error);
      throw new DaemonError("account_unreachable");
    }
    void onLoaded().catch((error: unknown) => console.error("Couldn't read the reviews", error));
  }

  async function ready() {
    const link = account.current();
    if (!link) throw new DaemonError("not_linked");
    if (loadedFor !== link) await joined(store, `load ${link.computerId}`, load);
  }

  const start = () =>
    void ready().catch(() => {
      if (account.current()) scheduler.later(pauses.load, start);
    });

  async function sendTopic(cloud: Cloud, secret: string, one: Extract<Unsent, { of: "topic" }>) {
    const { topicId, parts } = one;
    const named = [...parts.values()].map((name) => ({
      name,
      part: store.partNamed(name, topicId),
    }));
    const saved = named.flatMap(({ part }) => (part ? [part] : []));
    const removed = named.filter(({ part }) => !part).map(({ name }) => name);
    const base: Omit<KeepTopic, "saved"> = {
      topic: store.topic(topicId),
      listed: listed(topicId),
      removed,
    };
    for (const some of inRequests(saved)) await cloud.keepTopic(secret, { ...base, saved: some });
  }

  async function gone(removed: Promise<void>) {
    try {
      await removed;
    } catch (error) {
      if (!isRefused(error, "not_found")) throw error;
    }
  }

  async function send(cloud: Cloud, secret: string, one: Unsent): Promise<void> {
    switch (one.of) {
      case "project":
        return store.hasProject(one.projectId)
          ? cloud.keepProject(secret, store.project(one.projectId))
          : gone(cloud.removeProject(secret, one.projectId));
      case "samples": {
        const look = store.samples(one.projectId).find(({ area }) => area === one.area);
        return look ? cloud.keepSamples(secret, one.projectId, look) : undefined;
      }
      case "topic":
        return store.hasTopic(one.topicId) ? sendTopic(cloud, secret, one) : undefined;
      case "gone":
        return gone(cloud.removeTopic(secret, one.topicId));
    }
  }

  async function sendAll() {
    if (loadedFor === undefined || loadedFor !== account.current()) return;
    const failed: Unsent[] = [];
    let isUnreachable = false;
    for (const one of store.unsent()) {
      if (isUnreachable) {
        failed.push(one);
        continue;
      }
      try {
        await account.ask((cloud, secret) => send(cloud, secret, one));
      } catch (error) {
        console.error("The account server didn't keep a change", error);
        failed.push(one);
        isUnreachable = error instanceof DaemonError;
      }
    }
    if (failed.length === 0) return;
    store.putBack(failed);
    cancelRetry();
    cancelRetry = scheduler.later(pauses.send, () => sendNow());
  }

  function sendNow() {
    sending = sending.then(sendAll);
    return sending;
  }

  return {
    start,
    ready,
    send: sendNow,
    sendSoon() {
      cancelRetry();
      cancelRetry = scheduler.later(0, () => sendNow());
    },
    forget() {
      loadedFor = undefined;
      scheduler.stop();
      store.clear();
    },
    async keepFile(
      topicId: string,
      { name, type, path }: Record<"name" | "type" | "path", string>,
    ) {
      await sendNow();
      try {
        await account.ask(async (cloud, secret) =>
          cloud.keepFile(secret, topicId, { name, type, file: await openAsBlob(path) }),
        );
      } catch (error) {
        for (const reason of ["file_too_large", "storage_full"] as const) {
          if (isRefused(error, reason)) throw new DaemonError(reason, path);
        }
        throw error;
      }
    },
    removeFiles: (topicId: string, names: readonly string[]) =>
      account.ask((cloud, secret) => cloud.removeFiles(secret, topicId, names)),
    close: () => scheduler.stop(),
  };
}
