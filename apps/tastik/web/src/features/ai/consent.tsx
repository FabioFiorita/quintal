import { askBeforeAi, useAiChoice, type AiPermission } from "@quintal/ai/client";
import { siteOrigin, sitePath } from "@tastik/i18n/site";
import { useState } from "react";
import { useWorkspace } from "../workspace/dialogs.ts";
import { useLanguage } from "../../language.tsx";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@quintal/ui/shadcn/alert-dialog";

export function useAiFeatures() {
  const { aiChoice } = useWorkspace();
  return useAiChoice(aiChoice)?.enabled === true;
}

export function useAiConsent() {
  const { aiChoice } = useWorkspace();
  const [answer, setAnswer] = useState<((allowed: boolean) => void) | null>(null);

  function reply(allowed: boolean) {
    answer?.(allowed);
    setAnswer(null);
  }

  const ask = () => new Promise<boolean>((resolve) => setAnswer(() => resolve));

  return {
    async afterConsent(proceed: (permission: AiPermission) => void) {
      const permission = await askBeforeAi(aiChoice, ask);
      if (permission) proceed(permission);
    },
    dialog: <AiConsentDialog open={answer !== null} onAnswer={reply} />,
  };
}

function AiConsentDialog({
  open,
  onAnswer,
}: {
  open: boolean;
  onAnswer: (allowed: boolean) => void;
}) {
  const { t, locale } = useLanguage();
  return (
    <AlertDialog open={open} onOpenChange={(next) => (next ? undefined : onAnswer(false))}>
      <AlertDialogContent className="rounded-xl">
        <AlertDialogHeader>
          <AlertDialogTitle>{t("aiConsent.title")}</AlertDialogTitle>
          <AlertDialogDescription>{t("aiConsent.detailOnWeb")}</AlertDialogDescription>
        </AlertDialogHeader>
        <a
          className="justify-self-center text-sm sm:group-data-[size=default]/alert-dialog-content:justify-self-start text-muted-foreground underline underline-offset-4 hover:text-foreground"
          href={new URL(sitePath(locale, "privacy"), siteOrigin).href}
          target="_blank"
          rel="noreferrer"
        >
          {t("aiConsent.privacy")} <span aria-hidden="true">↗</span>
        </a>
        <AlertDialogFooter>
          <AlertDialogCancel>{t("aiConsent.notNow")}</AlertDialogCancel>
          <AlertDialogAction onClick={() => onAnswer(true)}>
            {t("aiConsent.allow")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
