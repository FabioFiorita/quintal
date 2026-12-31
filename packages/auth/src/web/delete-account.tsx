import { Confirm, FormProblem } from "@quintal/ui/web";
import { useState, type ReactNode } from "react";
import type { AccountResult } from "./account-app.ts";
import { useWebAccountLanguage } from "./account-language.ts";

export interface DeleteAccountProps {
  triggerVariant: "destructive" | "ghost";
  afterLeaving?: () => unknown;
  row?: (trigger: ReactNode) => ReactNode;
}

export function DeleteAccount({
  email,
  deleteAccount,
  aside,
  triggerVariant,
  afterLeaving,
  row,
}: DeleteAccountProps & {
  email: string;
  deleteAccount: AccountResult<"useDeleteAccount">;
  aside?: ReactNode;
}) {
  const { t, problemText } = useWebAccountLanguage();
  const [finalStep, setFinalStep] = useState(false);

  return (
    <>
      {(row ?? ((trigger: ReactNode) => trigger))(
        <Confirm
          trigger={t("deleteAccount.action")}
          triggerVariant={triggerVariant}
          title={t("deleteAccount.confirm")}
          description={t("deleteAccount.detail", { email })}
          aside={aside}
          confirm={t("deleteAccount.action")}
          cancel={t("app.cancel")}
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
        onConfirm={() => deleteAccount.mutateAsync().then(afterLeaving, () => undefined)}
      />
      {deleteAccount.isError ? <FormProblem message={problemText(deleteAccount.error)} /> : null}
    </>
  );
}
