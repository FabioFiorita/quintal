import type { AccountPreferences, List } from "@tastik/contracts";

export function listToReopen(
  lists: readonly List[],
  preferences: AccountPreferences,
): string | undefined {
  const last = preferences.lastListId;
  return last !== null && lists.some((list) => list.id === last) ? last : undefined;
}

export function launchReopener() {
  let launched = false;
  return (lists: readonly List[], preferences: AccountPreferences) => {
    if (launched) return undefined;
    launched = true;
    return listToReopen(lists, preferences);
  };
}

export const reopenOnLaunch = launchReopener();
