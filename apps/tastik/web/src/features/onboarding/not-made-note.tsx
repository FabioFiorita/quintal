import { madeStarterListQueryOptions, useSession, useTastikClient } from "@tastik/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";
import { RetryNote } from "../../retry-note.tsx";
import { useLanguage } from "../../language.tsx";

const route = getRouteApi("/_signedIn/_workspace/");

export function StarterListNotMade() {
  const { t } = useLanguage();
  const client = useTastikClient();
  const queryClient = useQueryClient();
  const { starterList } = route.useRouteContext();
  const accountId = useSession().data?.account.id ?? "";
  const made = useQuery({
    ...madeStarterListQueryOptions(client, queryClient, starterList, accountId),
    enabled: false,
  });
  if (!made.isError) return null;
  return (
    <RetryNote
      message={t("onboarding.made.failed")}
      onRetry={() => void made.refetch()}
      variant="default"
      className="mx-4 mt-4 w-auto"
    />
  );
}
