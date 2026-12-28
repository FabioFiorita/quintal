import type { ReviewList } from "@porcelain/client";
import type { TopicDetail } from "@porcelain/contracts";
import { useState, type ReactNode } from "react";
import { GroupCard } from "@/features/changes/group-card.tsx";
import { Maker, NotGrouped, OlderGroups } from "@/features/changes/grouping.tsx";
import { type Review, useReview } from "@/features/changes/use-review.ts";
import { ClaimsList } from "@/features/claims/claims-list.tsx";
import { useClaims } from "@/features/claims/use-claims.ts";
import { EvidenceList } from "@/features/evidence/evidence-list.tsx";
import { Failure, Loaded } from "@/features/loaded.tsx";
import { useTwoPanes } from "@/features/topic/panes.ts";
import { shownIn, usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { useKeys } from "@/ui/hooks/use-keys.ts";
import { EyeIcon, EyeOffIcon } from "@/ui/icons.ts";
import { Notice, Quiet } from "@/ui/notice.tsx";
import { ReviewHeader } from "./review-header.tsx";
import { hasTabs, ReviewMenu, ReviewPills, useReviewTabs } from "./review-tabs.tsx";

export function ReviewPane({ detail }: { detail: TopicDetail }) {
  const review = useReview();
  const desk = useClaims(detail);
  const tabs = useReviewTabs(detail, review.changes);
  const { place } = usePlace();
  const beside = useTwoPanes();
  const { open } = tabs;
  const [visited, setVisited] = useState<readonly ReviewList[]>([open]);
  if (!visited.includes(open)) setVisited([...visited, open]);
  const readsFiles = open === "changes" || shownIn(place) === "path";
  useKeys({
    ...(readsFiles && review.next ? { j: review.next } : {}),
    ...(readsFiles && review.previous ? { k: review.previous } : {}),
    ...(readsFiles ? { r: review.toggle } : {}),
    ...(readsFiles && review.finishGroup ? { g: review.finishGroup } : {}),
    ...desk.keys,
  });
  const lead = !beside && hasTabs(tabs) ? <ReviewMenu {...tabs} /> : null;
  const lists: Record<ReviewList, ReactNode> = {
    changes: <ChangesList review={review} lead={lead} />,
    claims: <ClaimsList detail={detail} desk={desk} lead={lead} />,
    evidence: <EvidenceList review={review} lead={lead} />,
  };
  return (
    <div className="flex h-full flex-col">
      {beside && hasTabs(tabs) ? <ReviewPills {...tabs} /> : null}
      <div className="relative min-h-0 flex-1">
        {visited.map((list) => (
          <div key={list} className={`absolute inset-0 ${list === open ? "" : "invisible"}`}>
            {lists[list]}
          </div>
        ))}
      </div>
    </div>
  );
}

function ChangesList({ review, lead }: { review: Review; lead: ReactNode }) {
  const { searching, query } = review;
  return (
    <div className="flex h-full flex-col">
      <ReviewHeader review={review} lead={lead} />
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto flex max-w-4xl flex-col gap-3 px-3 pt-3 pb-6 wide:px-4">
          {review.problem ? (
            <Notice>
              <Failure error={review.problem} />
            </Notice>
          ) : null}
          <Loaded query={query}>
            {({ files, related }) =>
              files.length === 0 ? (
                <NoChanges scope={review.scope} />
              ) : (
                <>
                  {related ? <OlderGroups related={related} /> : searching ? null : <NotGrouped />}
                  <Groups review={review} />
                  {searching ? null : <Supporting review={review} />}
                  {related && review.byChange ? <Maker related={related} /> : null}
                </>
              )
            }
          </Loaded>
        </div>
      </div>
    </div>
  );
}

function NoChanges({ scope }: Pick<Review, "scope">) {
  const { t } = useLanguage();
  return (
    <Quiet title={t("changes.none")}>
      <p className="text-muted-foreground">
        {t(scope === "topic" ? "changes.none.topic" : "changes.none.working")}
      </p>
    </Quiet>
  );
}

function Groups({ review }: { review: Review }) {
  const { t } = useLanguage();
  const { groups, openGroup, searching } = review;
  if (groups.length === 0) {
    return (
      <Quiet title={searching ? t("files.notFound") : review.words.left}>
        {searching ? null : (
          <p className="text-muted-foreground">{t("changes.allReviewed.body")}</p>
        )}
      </Quiet>
    );
  }
  const leading = openGroup ? undefined : groups.find(({ done }) => !done);
  return groups.map((group) => (
    <GroupCard key={group.key} group={group} leads={group.key === leading?.key} review={review} />
  ));
}

function Supporting({ review }: { review: Review }) {
  const { supporting, hides, words, toggleSupporting } = review;
  if (supporting === 0) return null;
  const Icon = hides ? EyeOffIcon : EyeIcon;
  return (
    <div className="flex items-center gap-2.5 rounded-xl border border-dashed border-edge py-1.5 pr-1.5 pl-3">
      <Icon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
      <p role="status" className="flex-1 text-pretty text-muted-foreground tabular-nums">
        {words.supporting}
      </p>
      <Button compact variant="ghost" onClick={toggleSupporting}>
        {words.toggle}
      </Button>
    </div>
  );
}
