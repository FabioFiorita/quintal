import type { Claim } from "@porcelain/contracts";
import { useDates } from "@/features/counts.ts";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";

type Decision = NonNullable<Claim["decision"]>;

export function DecisionRow({
  decision: { choice, note, sentToAgentAt },
  undoing,
  onUndo,
}: {
  decision: Decision;
  undoing: boolean;
  onUndo: (() => void) | undefined;
}) {
  const { t } = useLanguage();
  const dates = useDates();
  return (
    <div className="flex items-start gap-3 rounded-lg bg-sunk py-1.5 pr-1.5 pl-3">
      <div className="flex-1 py-1">
        <p>
          <span className="font-semibold">{t(`decision.${choice}`)}</span>{" "}
          <span className="text-muted-foreground">
            {sentToAgentAt
              ? t("decision.sent", { when: dates.moment(sentToAgentAt) })
              : t("decision.notSent")}
          </span>
        </p>
        {note ? <p className="mt-1 text-base whitespace-pre-wrap">{note}</p> : null}
      </div>
      {onUndo ? (
        <Button compact variant="ghost" loading={undoing} onClick={onUndo}>
          {t("decision.undo")}
        </Button>
      ) : null}
    </div>
  );
}
