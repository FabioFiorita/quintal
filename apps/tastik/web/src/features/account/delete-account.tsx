import { useDeleteAccount, useSession, useSubscriptionManagement } from "@tastik/client";
import { useState, type ReactNode } from "react";
import { useLanguage } from "../../language.tsx";
import { Confirm } from "../../ui/confirm.tsx";
import { LeaveFailure, useLeave } from "./leave.tsx";
import { ManageSubscription } from "./manage-subscription.tsx";

export function DeleteAccount({
  triggerVariant,
  afterLeaving,
  row,
}: {
  triggerVariant: "destructive" | "ghost";
  afterLeaving: () => Promise<unknown> | void;
  row?: (trigger: ReactNode) => ReactNode;
}) {
  const { t } = useLanguage();
  const email = useSession().data?.account.email ?? "";
  const deletion = useDeleteAccount();
  const { leave, failed } = useLeave(afterLeaving);
  const [finalStep, setFinalStep] = useState(false);
  const management = useSubscriptionManagement().data;
  const renewal = management?.renews
    ? t(management.store === "web" ? "deleteAccount.cancelsWeb" : "deleteAccount.keepsRenewing")
    : null;

  return (
    <>
      {(row ?? ((trigger: ReactNode) => trigger))(
        <Confirm
          trigger={t("deleteAccount.action")}
          triggerVariant={triggerVariant}
          title={t("deleteAccount.confirm")}
          description={t("deleteAccount.detail", { email })}
          aside={
            renewal ? (
              <div className="grid justify-items-start gap-2">
                <p className="font-medium">{renewal}</p>
                {management?.store === "web" || !management?.url ? null : (
                  <ManageSubscription url={management.url} />
                )}
              </div>
            ) : undefined
          }
          confirm={t("deleteAccount.action")}
          cancel={t("list.cancel")}
          onConfirm={async () => setFinalStep(true)}
        />,
      )}
      <Confirm
        open={finalStep}
        onOpenChange={setFinalStep}
        title={t("deleteAccount.finalTitle")}
        description={t("deleteAccount.finalDetail", { email })}
        confirm={t("deleteAccount.finalAction")}
        cancel={t("deleteAccount.keep")}
        onConfirm={() => leave(() => deletion.mutateAsync())}
      />
      <LeaveFailure failed={failed} />
    </>
  );
}
