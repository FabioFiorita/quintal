import { Alert, AlertAction, AlertDescription } from "@quintal/ui/shadcn/alert";
import { Button } from "@quintal/ui/shadcn/button";
import { madeStarterListQueryOptions, useSession, useTastikClient } from "@tastik/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";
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
    <Alert className="mx-4 mt-4 w-auto">
      <AlertDescription>{t("onboarding.made.failed")}</AlertDescription>
      <AlertAction>
        <Button size="sm" type="button" onClick={() => void made.refetch()}>
          {t("app.retry")}
        </Button>
      </AlertAction>
    </Alert>
  );
}
