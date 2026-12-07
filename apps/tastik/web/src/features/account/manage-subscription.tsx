import { buttonVariants } from "@quintal/ui/shadcn/button";
import { useLanguage } from "../../language.tsx";

export function ManageSubscription({ url, label }: { url: string; label?: string }) {
  const { t } = useLanguage();
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      aria-label={label === undefined ? undefined : t("subscription.manage")}
      className={buttonVariants({ variant: "outline" })}
    >
      {label ?? t("subscription.manage")} <span aria-hidden="true">↗</span>
    </a>
  );
}
