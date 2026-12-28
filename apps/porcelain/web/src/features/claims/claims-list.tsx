import { claimsToRead } from "@porcelain/client";
import type { TopicDetail } from "@porcelain/contracts";
import type { ReactNode } from "react";
import { useCounts } from "@/features/counts.ts";
import { usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { RefreshCwIcon } from "@/ui/icons.ts";
import { CheckProblem } from "./check-problem.tsx";
import { ClaimCard } from "./claim-card.tsx";
import { SendBar } from "./send-bar.tsx";
import type { Claims } from "./use-claims.ts";

export function ClaimsList({
  detail,
  desk,
  lead,
}: {
  detail: TopicDetail;
  desk: Claims;
  lead: ReactNode;
}) {
  const { t } = useLanguage();
  const counts = useCounts();
  const { place, pick } = usePlace();
  const { claims, waiting, toCheck } = claimsToRead(detail.claims);
  const { summary } = detail.topic;
  return (
    <div className="flex h-full flex-col">
      <div className="flex min-h-13 shrink-0 items-center gap-3 border-b px-3 wide:px-4">
        {lead}
        <p
          role="status"
          className={`flex-1 truncate font-semibold wide:pl-1 ${lead ? "sr-only" : ""} ${waiting > 0 ? "text-amber-ink" : ""}`}
        >
          {waiting > 0
            ? counts.needYou(waiting)
            : toCheck.length > 0
              ? counts.notChecked(toCheck.length)
              : t("claims.settled")}
        </p>
        {toCheck.length > 0 ? (
          <Button
            loading={toCheck.every((id) => desk.checking.has(id))}
            onClick={() => desk.check(toCheck)}
            className="ml-auto"
          >
            <RefreshCwIcon aria-hidden="true" />
            {counts.check(toCheck.length)}
          </Button>
        ) : null}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto flex max-w-4xl flex-col gap-2 px-2 pt-2 pb-6 wide:px-3">
          <CheckProblem desk={desk} />
          {summary && detail.explainers.length === 0 ? (
            <p className="px-3 py-1 text-base text-pretty">{summary}</p>
          ) : null}
          <ul aria-label={t("review.claims")} className="flex flex-col gap-0.5">
            {claims.map((claim) => {
              const open = claim.id === place.claim;
              return (
                <ClaimCard
                  key={claim.id}
                  {...desk.answering(claim)}
                  open={open}
                  onOpen={() => pick({ claim: open ? undefined : claim.id })}
                />
              );
            })}
          </ul>
        </div>
      </div>
      <SendBar detail={detail} />
    </div>
  );
}
