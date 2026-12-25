import { lastOpenList } from "@tastik/client";
import type { AccountPreferences, List } from "@tastik/contracts";

export function launchReopener() {
  let launched = false;
  return (lists: readonly List[], preferences: AccountPreferences) => {
    if (launched) return undefined;
    launched = true;
    return lastOpenList(lists, preferences);
  };
}

export const reopenOnLaunch = launchReopener();
