import type { TopicDetail } from "@porcelain/contracts";
import { Navigate } from "@tanstack/react-router";
import { GroupCard } from "@/features/changes/group-card.tsx";
import { Maker, NotGrouped, OlderGroups } from "@/features/changes/grouping.tsx";
import { type Review, useReview } from "@/features/changes/use-review.ts";
import { ClaimsBar } from "@/features/claims/claims-bar.tsx";
import { useClaims } from "@/features/claims/use-claims.ts";
import { placeOfComment } from "@/features/comments/place-of-comment.ts";
import { Failure, Loaded } from "@/features/loaded.tsx";
import { shownIn, usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { useKeys } from "@/ui/hooks/use-keys.ts";
import { Notice, Quiet } from "@/ui/notice.tsx";
import { ReviewHeader } from "./review-header.tsx";
import { WholeChange } from "./whole-change.tsx";

export function ReviewPane({ detail }: { detail: TopicDetail }) {
  const review = useReview();
  const desk = useClaims(detail);
  const { searching, query } = review;
  useKeys({
    ...(review.next ? { j: review.next } : {}),
    ...(review.previous ? { k: review.previous } : {}),
    r: review.toggle,
    ...(review.finishGroup ? { g: review.finishGroup } : {}),
    ...desk.keys,
  });
  return (
    <div className="flex h-full flex-col">
      <ToComment detail={detail} review={review} />
      <ReviewHeader review={review} claims={detail.claims} />
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto flex max-w-4xl flex-col gap-3 px-3 pt-3 pb-6 wide:px-4">
          {review.problem ? (
            <Notice>
              <Failure error={review.problem} />
            </Notice>
          ) : null}
          <Loaded query={query}>
            {({ files, related }) => (
              <>
                {files.length === 0 ? (
                  <NoChanges scope={review.scope} />
                ) : (
                  <>
                    {related ? (
                      <OlderGroups related={related} />
                    ) : searching ? null : (
                      <NotGrouped />
                    )}
                    <Groups review={review} />
                  </>
                )}
                {searching ? null : <WholeChange detail={detail} review={review} />}
                {related && review.byChange ? <Maker related={related} /> : null}
              </>
            )}
          </Loaded>
        </div>
      </div>
      <ClaimsBar detail={detail} desk={desk} />
    </div>
  );
}

function ToComment({
  detail: { comments },
  review: { query, changed },
}: {
  detail: TopicDetail;
  review: Review;
}) {
  const { topicId, view, place, kept } = usePlace();
  const comment = comments.find(({ id }) => id === place.comment);
  if (!comment || shownIn(place) || !query.data) return null;
  const at = placeOfComment(comment, changed);
  if (!at) return null;
  return (
    <Navigate
      to="/topics/$topicId/$view"
      params={{ topicId, view }}
      search={{ ...kept, ...at, proof: "open" }}
      replace
    />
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
