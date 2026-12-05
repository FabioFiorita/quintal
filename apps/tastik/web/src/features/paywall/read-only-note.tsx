import { subscriptionQueryOptions, useSession, useTastikClient } from "@tastik/client";
import { useQuery } from "@tanstack/react-query";
import { Link, useLocation } from "@tanstack/react-router";
import { useLanguage } from "../../language.tsx";
import { Alert, AlertAction, AlertDescription } from "@quintal/ui/shadcn/alert";
import { buttonVariants } from "@quintal/ui/shadcn/button";

export function ReadOnlyNote({ className }: { className?: string }) {
  const { t } = useLanguage();
  const signedIn = useSession().data != null;
  const subscription = useQuery({
    ...subscriptionQueryOptions(useTastikClient()),
    enabled: signedIn,
  });
  const here = useLocation({ select: (location) => location.href });
  if (subscription.data?.active !== false) return null;
  return (
    <Alert role="status" className={className}>
      <AlertDescription>{t("paywall.readOnly")}</AlertDescription>
      <AlertAction>
        <Link to="/subscribe" search={{ next: here }} className={buttonVariants({ size: "sm" })}>
          {t("paywall.subscribe")}
        </Link>
      </AlertAction>
    </Alert>
  );
}
