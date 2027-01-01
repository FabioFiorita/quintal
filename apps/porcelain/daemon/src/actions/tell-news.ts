import type { ListedTopic } from "@porcelain/contracts";
import { pushKinds, waitsForReview } from "@porcelain/contracts/rules";
import { createScheduler } from "../scheduler.ts";
import type { Store } from "../store.ts";
import type { Account } from "../features/account/account.ts";
import { listedTopics } from "../features/topics/topics.ts";

const untilRetry = 15 * 1000;

const waitsOn = {
  ready: waitsForReview,
  asked: ({ news }: ListedTopic) => news.asked.length > 0,
  answered: ({ news }: ListedTopic) => news.answered.length > 0,
};

function newlyWaits(before: ListedTopic | undefined, now: ListedTopic) {
  if (now.archivedAt !== null) return undefined;
  return pushKinds.find((kind) => waitsOn[kind](now) && !(before && waitsOn[kind](before)));
}

const byId = (topics: readonly ListedTopic[]) => new Map(topics.map((topic) => [topic.id, topic]));

export type NewsTeller = ReturnType<typeof tellNews>;

export function tellNews({ store, account }: { store: Store; account: Account }) {
  const scheduler = createScheduler();
  const listed = () => listedTopics({ store });
  let told = byId(listed());
  let hasNews = true;
  let telling = Promise.resolve();
  let cancelPlanned = () => {};

  function plan(milliseconds: number) {
    cancelPlanned();
    cancelPlanned = scheduler.later(milliseconds, () => tell());
  }

  async function tellOnce() {
    if (!hasNews || !account.current()) return;
    hasNews = false;
    const now = listed();
    const waiting = now.flatMap((topic) => {
      const kind = newlyWaits(told.get(topic.id), topic);
      return kind ? [{ kind, topicId: topic.id, title: topic.title }] : [];
    });
    const news = { machineId: store.machineId, ...store.news(), waiting };
    try {
      await account.ask((cloud, secret) => cloud.tell(secret, news));
      told = byId(now);
    } catch (error) {
      console.error("The account server didn't hear what changed", error);
      hasNews = true;
      plan(untilRetry);
    }
  }

  function tell() {
    telling = telling.then(tellOnce);
    return telling;
  }

  return {
    changed() {
      hasNews = true;
      plan(0);
    },
    tell,
    close: () => scheduler.stop(),
  };
}
