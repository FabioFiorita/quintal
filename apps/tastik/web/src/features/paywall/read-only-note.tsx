import { subscriptionQueryOptions, useSession, useTastikClient } from "@tastik/client";
import { useQuery } from "@tanstack/react-query";
import { Link, useLocation } from "@tanstack/react-router";
import { useLanguage } from "../../language.tsx";
import { Alert, AlertAction, AlertDescription } from "../../ui/shadcn/alert.tsx";
import { buttonVariants } from "../../ui/shadcn/button.tsx";

export function ReadOnlyNote() {
  const { t } = useLanguage();
  const signedIn = useSession().data != null;
  const subscription = useQuery({
    ...subscriptionQueryOptions(useTastikClient()),
    enabled: signedIn,
  });
  const here = useLocation({ select: (location) => location.href });
  if (subscription.data?.active !== false) return null;
  return (
    <Alert role="status">
      <AlertDescription>{t("paywall.readOnly")}</AlertDescription>
      <AlertAction>
        <Link to="/subscribe" search={{ next: here }} className={buttonVariants({ size: "sm" })}>
          {t("paywall.subscribe")}
        </Link>
      </AlertAction>
    </Alert>
  );
}
