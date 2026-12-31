import { placeOfComment, useIsComputerOff } from "@porcelain/client";
import type { TopicDetail } from "@porcelain/contracts";
import { Navigate } from "@tanstack/react-router";
import { GroupCard } from "@/features/changes/group-card.tsx";
import { Returned } from "@/features/changes/returned.tsx";
import { type Review, useReview } from "@/features/changes/use-review.ts";
import { ClaimsBar } from "@/features/claims/claims-bar.tsx";
import { useClaims } from "@/features/claims/use-claims.ts";
import { Failure, Loaded } from "@/features/loaded.tsx";
import { SetupCard } from "@/features/project-setup.tsx";
import { ReviewSamples } from "@/features/samples/review-samples.tsx";
import { keepListTop } from "@/features/topic/kept-place.ts";
import { ReturnToList } from "@/features/topic/kept-scroll.tsx";
import { shownIn, usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { useKeys } from "@/ui/hooks/use-keys.ts";
import { Notice, Quiet } from "@/ui/notice.tsx";
import { ApprovalBar } from "./approval-bar.tsx";
import { Asking, Looked } from "./asking.tsx";
import { OtherFiles } from "./other-files.tsx";
import { ReviewHeader } from "./review-header.tsx";
import { Story } from "./story.tsx";
import { Surprises } from "./surprises.tsx";
import { WholeChange } from "./whole-change.tsx";

export function ReviewPane({ detail }: { detail: TopicDetail }) {
  const topicId = detail.topic.id;
  const review = useReview();
  const desk = useClaims(detail);
  const { find, query } = review;
  const isOff = useIsComputerOff(topicId);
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
      <ReviewHeader review={review} detail={detail} />
      <div
        data-keeps-place
        onScroll={({ currentTarget }) => keepListTop(topicId, currentTarget.scrollTop)}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
      >
        <div className="mx-auto flex max-w-4xl flex-col gap-3 px-3 pt-3 pb-6 wide:px-4">
          {review.problem ? (
            <Notice>
              <Failure error={review.problem} />
            </Notice>
          ) : null}
          {review.isAway ? (
            <>
              <Story detail={detail} />
              <WholeChange detail={detail} review={review} />
            </>
          ) : (
            <Loaded query={query}>
              {(changes) => {
                const { files, related } = changes;
                return (
                  <>
                    {find ? null : <Story detail={detail} changes={changes} />}
                    {find ? null : <Returned files={files} />}
                    {related?.current || find || files.length === 0 || detail.merged ? null : (
                      <Asking detail={detail} isWritten={related !== null} />
                    )}
                    {find ? null : <SetupCard projectId={detail.project.id} />}
                    {find ? null : <Surprises detail={detail} related={related} />}
                    {find ? null : <ReviewSamples detail={detail} files={files} />}
                    {files.length > 0 || find ? (
                      <Groups review={review} />
                    ) : (
                      <NoChanges scope={review.scope} />
                    )}
                    {find ? (
                      <OtherFiles find={find} groups={review.groups} />
                    ) : (
                      <WholeChange detail={detail} review={review} />
                    )}
                    {find ? null : <Looked detail={detail} changes={changes} />}
                    <ReturnToList topicId={topicId} />
                  </>
                );
              }}
            </Loaded>
          )}
        </div>
      </div>
      <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t bg-sunk px-4 py-2.5 empty:hidden wide:px-5">
        {isOff ? null : <ClaimsBar detail={detail} desk={desk} />}
        <ApprovalBar detail={detail} finished={review.left === 0 && review.progress.total > 0} />
      </div>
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
  const { topicId, place, kept } = usePlace();
  const comment = comments.find(({ id }) => id === place.comment);
  if (!comment || shownIn(place) || !query.data) return null;
  const at = placeOfComment(comment, changed);
  if (!at) return null;
  return (
    <Navigate
      to="/topics/$topicId/review"
      params={{ topicId }}
      search={{ ...kept, comment: comment.id, ...at, proof: "open" }}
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
  const { groups, openGroup, find } = review;
  if (groups.length === 0 && !find) {
    return (
      <Quiet title={review.words.left}>
        <p className="text-muted-foreground">{t("changes.allReviewed.body")}</p>
      </Quiet>
    );
  }
  const leading = openGroup ? undefined : groups.find(({ done }) => !done);
  return groups.map((group) => (
    <GroupCard key={group.key} group={group} leads={group.key === leading?.key} review={review} />
  ));
}
