import { ActionScreen, MainAction, ScreenMessage, SecondaryAction } from "@quintal/ui/mobile";
import type { ReactNode } from "react";
import { useSubscriptionLanguage } from "./language.ts";
import { useRestorePurchases, type RestorePurchasesOptions } from "./restore-purchases.ts";

export function ProQuestion({
  scene,
  onDone,
  ...options
}: RestorePurchasesOptions & { scene: ReactNode; onDone: () => void }) {
  const { t } = useSubscriptionLanguage();
  const restore = useRestorePurchases(options);
  const ask = () => restore.mutate();

  if (restore.data === true) {
    return (
      <ActionScreen>
        {scene}
        <ScreenMessage title={t("proQuestion.backTitle")} body={t("proQuestion.backBody")} />
        <MainAction label={t("proQuestion.continue")} onPress={onDone} />
      </ActionScreen>
    );
  }

  if (restore.data === false) {
    return (
      <ActionScreen>
        {scene}
        <ScreenMessage title={t("proQuestion.noneTitle")} body={t("proQuestion.noneBody")} />
        <MainAction label={t("proQuestion.continue")} onPress={onDone} />
        <SecondaryAction label={t("app.retry")} onPress={ask} />
      </ActionScreen>
    );
  }

  return (
    <ActionScreen>
      {scene}
      <ScreenMessage title={t("proQuestion.title")} body={t("proQuestion.body")} />
      <MainAction
        label={t("paywall.restore")}
        loading={restore.isPending}
        problem={restore.isError ? t("paywall.restoreFailed") : undefined}
        onPress={ask}
      />
      <SecondaryAction
        label={t("proQuestion.neverHad")}
        disabled={restore.isPending}
        onPress={onDone}
      />
    </ActionScreen>
  );
}
