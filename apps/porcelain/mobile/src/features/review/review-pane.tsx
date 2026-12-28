import type { ReviewList } from "@porcelain/client";
import type { ChangeScope, TopicDetail } from "@porcelain/contracts";
import { useState, type ReactNode } from "react";
import { useLanguage } from "../../language.ts";
import { Button, Glyph, Note, Quiet, Revealed, Scroll, View, Words } from "../../ui/index.ts";
import { GroupTray } from "../changes/group-tray.tsx";
import { Maker, NotGrouped } from "../changes/grouping.tsx";
import { type Review, useReview } from "../changes/use-review.ts";
import { ClaimsList } from "../claims/claims-list.tsx";
import { EvidenceList } from "../evidence/evidence-list.tsx";
import { Failure, Loaded } from "../loaded.tsx";
import { usePlace } from "../topic/place.ts";
import { Progress, ReviewHeader } from "./review-header.tsx";
import { useReviewSwitcher } from "./review-switcher.tsx";

export function ReviewPane({ detail }: { detail: TopicDetail }) {
  const { target } = usePlace();
  const [scope, setScope] = useState<ChangeScope>(target.scope ?? "topic");
  const review = useReview(scope);
  const { open, lead, sheet } = useReviewSwitcher(detail, review.changes);
  const [visited, setVisited] = useState<readonly ReviewList[]>([open]);
  if (!visited.includes(open)) setVisited([...visited, open]);
  const lists: Record<ReviewList, ReactNode> = {
    changes: <ChangesList review={review} lead={lead} onScope={setScope} />,
    claims: <ClaimsList detail={detail} lead={lead} />,
    evidence: <EvidenceList review={review} lead={lead} />,
  };
  return (
    <>
      {visited.map((list) => (
        <View key={list} fill shown={list === open}>
          {lists[list]}
        </View>
      ))}
      {sheet}
    </>
  );
}

function ChangesList({
  review,
  lead,
  onScope,
}: {
  review: Review;
  lead: ReactNode;
  onScope: (scope: ChangeScope) => void;
}) {
  const { t } = useLanguage();
  const { find, scope } = review;
  return (
    <>
      <ReviewHeader review={review} lead={lead} onScope={onScope} />
      <Scroll paper tight refresh={review.query.refetch}>
        <Progress review={review} />
        {review.problem ? (
          <Note>
            <Failure error={review.problem} />
          </Note>
        ) : null}
        <Loaded query={review.query}>
          {({ files, related }) =>
            files.length === 0 ? (
              <Quiet
                title={t("changes.none")}
                body={t(scope === "topic" ? "changes.none.topic" : "changes.none.working")}
              />
            ) : (
              <>
                {related || find ? null : <NotGrouped />}
                <Groups review={review} />
                {find ? null : <Supporting review={review} />}
                {related && review.byChange ? <Maker related={related} /> : null}
              </>
            )
          }
        </Loaded>
      </Scroll>
    </>
  );
}

function Groups({ review }: { review: Review }) {
  const { t } = useLanguage();
  const { target } = usePlace();
  const { groups, find, words } = review;
  if (groups.length === 0) {
    return find ? (
      <Quiet title={t("files.notFound")} />
    ) : (
      <Quiet title={words.left} body={t("changes.allReviewed.body")} />
    );
  }
  return groups.map((group) => (
    <Revealed key={group.key} on={group.files.some(({ path }) => path === target.path)}>
      <GroupTray group={group} review={review} />
    </Revealed>
  ));
}

function Supporting({ review: { supporting, hides, words, support } }: { review: Review }) {
  if (supporting === 0) return null;
  return (
    <View layout="row" gap="regular" ground="sunk" pad="all">
      <Glyph name={hides ? "eyeOff" : "eye"} tone="quiet" />
      <View fill>
        <Words size="small" tone="quiet" live>
          {words.supporting}
        </Words>
      </View>
      <Button
        kind="secondary"
        size="compact"
        label={words.toggle}
        onPress={() => support(hides ? "shown" : "hidden")}
      />
    </View>
  );
}
