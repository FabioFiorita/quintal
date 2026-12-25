import { useNavigation, useRouter } from "expo-router";
import { useRef } from "react";

export function useOpenOnceSaved(listId: string, onOpen: () => void) {
  const router = useRouter();
  const navigation = useNavigation();
  const waiting = useRef<string>(undefined);

  function open(itemId: string) {
    onOpen();
    router.navigate(`/lists/${listId}/items/${itemId}`);
  }

  return {
    open,
    waitFor(itemId: string | undefined) {
      waiting.current = itemId;
    },
    saved(itemId: string) {
      if (waiting.current !== itemId) return;
      waiting.current = undefined;
      if (navigation.isFocused()) open(itemId);
    },
  };
}
