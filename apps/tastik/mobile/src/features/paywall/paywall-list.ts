import { useKeptOnDevice } from "@quintal/onboarding/client";
import { useLists } from "@tastik/client";
import { useIntegrations } from "../../integrations/provider.ts";
import { firstAnswerPending, useLanguage } from "../../ui/index.ts";

export function usePaywallList(): string | undefined {
  const { t } = useLanguage();
  const kept = useKeptOnDevice(useIntegrations().starterList);
  const lists = useLists();
  if (kept) return kept.name;
  if (kept === undefined || firstAnswerPending(lists)) return undefined;
  return lists.data?.find((list) => list.role === "owner")?.name ?? t("paywall.yourLists");
}
