import { useLists, useSubscription, useV4ActiveLists } from "@tastik/client";
import type { Lists, V4ActiveLists } from "@tastik/contracts";
import type { Subscription } from "@quintal/subscriptions/contracts";
import { useRouter } from "expo-router";
import { Keyboard } from "react-native";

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

export function useNewList() {
  const router = useRouter();
  const subscription = useSubscription().data;
  const v4ActiveLists = useV4ActiveLists().data;
  const lists = useLists().data;
  return () => {
    Keyboard.dismiss();
    router.navigate(newListScreen({ subscription, v4ActiveLists, lists }));
  };
}
