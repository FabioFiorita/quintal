import {
  listsQueryOptions,
  subscriptionQueryOptions,
  v4ActiveListsQueryOptions,
  useSession,
  useTastikClient,
} from "@tastik/client";
import { useQuery } from "@tanstack/react-query";
import { Link, useLocation } from "@tanstack/react-router";
import { useLanguage } from "../../language.tsx";
import { Alert, AlertDescription } from "@quintal/ui/shadcn/alert";
import { buttonVariants } from "@quintal/ui/shadcn/button";

import { FreeLists } from "./free-lists.tsx";

export function ReadOnlyNote({ className }: { className?: string }) {
  const { t } = useLanguage();
  const signedIn = useSession().data != null;
  const client = useTastikClient();
  const subscription = useQuery({ ...subscriptionQueryOptions(client), enabled: signedIn });
  const lists = useQuery({ ...listsQueryOptions(client), enabled: signedIn });
  const active = useQuery({
    ...v4ActiveListsQueryOptions(client),
    enabled: signedIn && subscription.data?.active === false,
  });
  const here = useLocation({ select: (location) => location.href });
  if (!signedIn || subscription.data?.active !== false || !lists.data || active.isPending)
    return null;
  if (!active.data && !lists.data.some((list) => list.role === "owner")) return null;
  return (
    <Alert role="status" className={className}>
      <div className="flex flex-wrap items-center gap-2">
        {active.data ? (
          <FreeLists lists={lists.data} active={active.data} />
        ) : (
          <AlertDescription className="flex-1 basis-52">{t("paywall.readOnly")}</AlertDescription>
        )}
        <Link to="/subscribe" search={{ next: here }} className={buttonVariants({ size: "sm" })}>
          {t("paywall.subscribe")}
        </Link>
      </div>
    </Alert>
  );
}
