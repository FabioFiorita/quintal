import { type needsYou, useCheckProblem } from "@porcelain/client";
import type { Claims } from "@/features/claims/use-claims.ts";
import { useCounts } from "@/features/counts.ts";
import { Failure } from "@/features/loaded.tsx";
import { usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { ChevronRightIcon, RefreshCwIcon } from "@/ui/icons.ts";
import { Notice } from "@/ui/notice.tsx";
import { StatusMark } from "@/ui/status-mark.tsx";

export function NeedsYou({ needs, desk }: { needs: ReturnType<typeof needsYou>; desk: Claims }) {
  const { t } = useLanguage();
  const counts = useCounts();
  const { topicId } = usePlace();
  const unanswered = useCheckProblem(topicId);
  const { claims, toCheck } = needs;
  const { problem, checking, check, jump } = desk;
  if (claims.length + toCheck.length === 0 && !problem && !unanswered) return null;
  return (
    <section
      aria-label={t("needs.title")}
      className="rounded-xl border border-amber/45 bg-amber-soft p-1.5"
    >
      <div className="flex min-h-8 items-center gap-3 pr-1 pl-3">
        <h2 className="flex-1 font-sans text-sm font-semibold text-amber-ink">
          {t("needs.title")}
        </h2>
        {toCheck.length > 0 ? (
          <Button
            compact
            loading={toCheck.every((id) => checking.has(id))}
            onClick={() => check(toCheck)}
          >
            <RefreshCwIcon aria-hidden="true" />
            {counts.check(toCheck.length)}
          </Button>
        ) : null}
      </div>
      {problem || unanswered ? (
        <Notice>{problem ? <Failure error={problem} /> : t("claims.noChecker")}</Notice>
      ) : null}
      {claims.length > 0 ? (
        <ul>
          {claims.map(({ claim: { id, title, status }, reason }) => (
            <li key={id}>
              <button
                type="button"
                onClick={() => jump(id)}
                className="flex w-full items-start gap-2.5 rounded-lg px-3 py-1.5 text-left transition-colors hover:bg-amber-mark"
              >
                <StatusMark mark={status} className="mt-0.5" />
                <span className="min-w-0 flex-1">
                  <span className="block font-medium text-pretty">{title}</span>
                  <span className="line-clamp-2 text-pretty text-foreground/75">{reason}</span>
                </span>
                <ChevronRightIcon
                  aria-hidden="true"
                  className="mt-0.5 size-4 shrink-0 text-amber-ink"
                />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
