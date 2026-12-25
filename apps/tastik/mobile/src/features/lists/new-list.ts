import { useLists, useSubscription, useV4ActiveLists } from "@tastik/client";
import { useRouter } from "expo-router";
import { Keyboard } from "react-native";
import { newListScreen } from "./new-list-screen.ts";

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
