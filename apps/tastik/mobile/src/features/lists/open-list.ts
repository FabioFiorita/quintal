import { useLists, usePreferences } from "@tastik/client";
import { useRouter } from "expo-router";
import { useWideScreen } from "../../ui/index.ts";
import { listToOpenBeside } from "./reopen.ts";

export function useOpenList() {
  const router = useRouter();
  const wide = useWideScreen();
  return (listId: string) =>
    wide ? router.dismissTo(`/lists/${listId}`) : router.navigate(`/lists/${listId}`);
}

export function useLeaveScreenOf(goneId: string) {
  const router = useRouter();
  const wide = useWideScreen();
  const lists = useLists().data;
  const preferences = usePreferences().data;
  return () => {
    const next =
      wide && lists && preferences
        ? listToOpenBeside(
            lists.filter(({ id }) => id !== goneId),
            preferences,
          )
        : undefined;
    router.dismissTo(next ? `/lists/${next}` : "/");
  };
}
