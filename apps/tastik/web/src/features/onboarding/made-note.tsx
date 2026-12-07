import { Alert, AlertDescription } from "@quintal/ui/shadcn/alert";
import { useSubscriptionManagement } from "@tastik/client";
import { useLanguage } from "../../language.tsx";

export function MadeListNote() {
  const { t } = useLanguage();
  const trial = useSubscriptionManagement().data?.trial;
  return (
    <div className="px-4 pt-3">
      <Alert role="status">
        <AlertDescription className="grid gap-1 [&_p:not(:last-child)]:mb-0">
          {trial === undefined ? null : (
            <p className="text-foreground">
              {trial ? t("onboarding.made.trial") : t("onboarding.made.subscribed")}
            </p>
          )}
          <p>{t("onboarding.made.smartAdd")}</p>
        </AlertDescription>
      </Alert>
    </div>
  );
}
