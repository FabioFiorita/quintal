import type { Subscription } from "@quintal/subscriptions/contracts";
import type { Lists, V4ActiveLists } from "@tastik/contracts";

export function newListScreen({
  subscription,
  v4ActiveLists,
  lists,
}: {
  subscription: Subscription | undefined;
  v4ActiveLists: V4ActiveLists | null | undefined;
  lists: Lists | undefined;
}) {
  const firstList =
    subscription?.active === false &&
    v4ActiveLists === null &&
    lists?.every((list) => list.role !== "owner") === true;
  return firstList ? "/first-list" : "/new-list";
}
