import { FormProblem } from "@quintal/ui/web";
import { useState } from "react";
import { useLanguage } from "../../language.tsx";

export function useLeave(afterLeaving: () => Promise<unknown> | void) {
  const [failed, setFailed] = useState(false);

  async function leave(action: () => Promise<unknown>) {
    setFailed(false);
    try {
      await action();
    } catch {
      setFailed(true);
      return;
    }
    await afterLeaving();
  }

  return { leave, failed };
}

export function LeaveFailure({ failed }: { failed: boolean }) {
  const { t } = useLanguage();
  return failed ? <FormProblem message={t("signIn.failure")} /> : null;
}
