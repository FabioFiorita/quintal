import { useLists, useSession, useSubscription, useV4ActiveLists } from "@tastik/client";
import { Link, useLocation } from "@tanstack/react-router";
import { useLanguage } from "../../language.tsx";
import { Alert, AlertDescription } from "@quintal/ui/shadcn/alert";
import { buttonVariants } from "@quintal/ui/shadcn/button";
import { FreeLists } from "./free-lists.tsx";

export function ReadOnlyNote({ className }: { className?: string }) {
  const signedIn = useSession().data != null;
  return signedIn ? <AccountNote className={className} /> : null;
}

function AccountNote({ className }: { className?: string }) {
  const { t } = useLanguage();
  const subscription = useSubscription();
  const active = useV4ActiveLists();
  const lists = useLists().data;
  const here = useLocation({ select: (location) => location.href });
  if (subscription.data?.active !== false || !lists || active.isPending) return null;
  if (!active.data && !lists.some((list) => list.role === "owner")) return null;
  return (
    <Alert role="status" className={className}>
      <div className="flex flex-wrap items-center gap-2">
        {active.data ? (
          <FreeLists lists={lists} active={active.data} />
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
