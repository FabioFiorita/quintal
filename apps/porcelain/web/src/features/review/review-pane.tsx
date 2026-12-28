import { needsYou } from "@porcelain/client";
import type { TopicDetail } from "@porcelain/contracts";
import { GroupCard } from "@/features/changes/group-card.tsx";
import { Maker, NotGrouped, OlderGroups } from "@/features/changes/grouping.tsx";
import { type Review, useReview } from "@/features/changes/use-review.ts";
import { SendBar } from "@/features/claims/send-bar.tsx";
import { type Claims, useClaims } from "@/features/claims/use-claims.ts";
import { Failure, Loaded } from "@/features/loaded.tsx";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { useKeys } from "@/ui/hooks/use-keys.ts";
import { EyeIcon, EyeOffIcon } from "@/ui/icons.ts";
import { Notice, Quiet } from "@/ui/notice.tsx";
import { Briefing } from "./briefing.tsx";
import { NeedsYou } from "./needs-you.tsx";
import { ReviewHeader } from "./review-header.tsx";
import { WholeChange } from "./whole-change.tsx";

export function ReviewPane({ detail }: { detail: TopicDetail }) {
  const { t } = useLanguage();
  const review = useReview();
  const desk = useClaims(detail);
  const { searching, query, attachedTo } = review;
  useKeys({
    ...(review.next ? { j: review.next } : {}),
    ...(review.previous ? { k: review.previous } : {}),
    r: review.toggle,
    ...(review.finishGroup ? { g: review.finishGroup } : {}),
    ...desk.keys,
  });
  return (
    <div className="flex h-full flex-col">
      <ReviewHeader review={review} />
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto flex max-w-4xl flex-col gap-3 px-3 pt-3 pb-6 wide:px-4">
          {review.problem ? (
            <Notice>
              <Failure error={review.problem} />
            </Notice>
          ) : null}
          {searching ? null : (
            <>
              <Briefing detail={detail} />
              <NeedsYou needs={needsYou(t, detail.claims)} desk={desk} />
              <WholeChange attached={attachedTo(undefined)} desk={desk} />
            </>
          )}
          <Loaded query={query}>
            {({ files, related }) =>
              files.length === 0 ? (
                <NoChanges scope={review.scope} />
              ) : (
                <>
                  {related ? <OlderGroups related={related} /> : searching ? null : <NotGrouped />}
                  <Groups review={review} desk={desk} />
                  {searching ? null : <Supporting review={review} />}
                  {related && review.byChange ? <Maker related={related} /> : null}
                </>
              )
            }
          </Loaded>
        </div>
      </div>
      <SendBar detail={detail} />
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

function Groups({ review, desk }: { review: Review; desk: Claims }) {
  const { t } = useLanguage();
  const { groups, openGroup, searching, attachedTo } = review;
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
    <GroupCard
      key={group.key}
      group={group}
      attached={searching ? { claims: [], evidence: [] } : attachedTo(group.key)}
      leads={group.key === leading?.key}
      review={review}
      desk={desk}
    />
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
