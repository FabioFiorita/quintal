import { useKeptOnDevice } from "@quintal/onboarding/client";
import { firstAnswerPending } from "@quintal/ui/hooks/first-answer-pending";
import { useLists } from "../lists/lists.ts";
import type { StarterListOnDevice } from "../onboarding/starter-list.ts";

export function usePaywallList(
  starterList: StarterListOnDevice,
  noList: string,
): string | undefined {
  const made = useKeptOnDevice(starterList);
  const lists = useLists();
  if (made) return made.name;
  if (made === undefined || firstAnswerPending(lists)) return undefined;
  return lists.data?.find((list) => list.role === "owner")?.name ?? noList;
}
