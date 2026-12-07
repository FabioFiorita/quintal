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
  return failed ? (
    <p role="alert" className="text-sm text-destructive">
      {t("signIn.failure")}
    </p>
  ) : null;
}
