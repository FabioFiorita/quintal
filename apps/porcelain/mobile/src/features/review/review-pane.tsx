import type { ChangeScope, TopicDetail } from "@porcelain/contracts";
import { useApproval } from "@porcelain/client";
import { useState } from "react";
import { useLanguage } from "../../language.ts";
import { Note, Quiet, Revealed, Scroll } from "../../ui/index.ts";
import { GroupTray } from "../changes/group-tray.tsx";
import { Maker, NewCommits, NotGrouped } from "../changes/grouping.tsx";
import { type Review, useReview } from "../changes/use-review.ts";
import { WholeChange } from "../changes/whole-change.tsx";
import { ClaimsBar } from "../claims/claims-bar.tsx";
import { Failure, Loaded } from "../loaded.tsx";
import { usePlace } from "../topic/place.ts";
import { ApprovalBar, hasApprovalBar } from "./approval-bar.tsx";
import { OtherFiles } from "./other-files.tsx";
import { Progress, ReviewHeader } from "./review-header.tsx";
import { Surprises } from "./surprises.tsx";
import { Story } from "./story.tsx";

export function ReviewPane({ detail }: { detail: TopicDetail }) {
  const { t } = useLanguage();
  const { target } = usePlace();
  const approval = useApproval(useLanguage(), detail);
  const [scope, setScope] = useState<ChangeScope>(target.scope ?? "topic");
  const review = useReview(scope);
  const { find } = review;
  return (
    <>
      <ReviewHeader detail={detail} review={review} onScope={setScope} />
      <Scroll paper tight refresh={review.query.refetch}>
        <Progress review={review} claims={detail.claims} />
        {review.problem ? (
          <Note>
            <Failure error={review.problem} />
          </Note>
        ) : null}
        <Loaded query={review.query}>
          {(changes) => {
            const { files, related } = changes;
            return (
              <>
                {find ? null : <Story detail={detail} related={related} />}
                {related?.current === false ? <NewCommits changes={changes} /> : null}
                {files.length === 0 && !find ? (
                  <Quiet
                    title={t("changes.none")}
                    body={t(scope === "topic" ? "changes.none.topic" : "changes.none.working")}
                  />
                ) : (
                  <>
                    {related || find ? null : <NotGrouped />}
                    {find ? null : <Surprises detail={detail} related={related} scope={scope} />}
                    <Groups review={review} />
                  </>
                )}
                {find ? (
                  <OtherFiles review={review} />
                ) : (
                  <WholeChange detail={detail} review={review} />
                )}
                {related?.current && review.byChange ? <Maker related={related} /> : null}
              </>
            );
          }}
        </Loaded>
      </Scroll>
      <ClaimsBar detail={detail} last={!hasApprovalBar(approval)} />
      <ApprovalBar detail={detail} approval={approval} />
    </>
  );
}

function Groups({ review }: { review: Review }) {
  const { t } = useLanguage();
  const { target } = usePlace();
  const { groups, find, words } = review;
  if (groups.length === 0) {
    return find ? null : <Quiet title={words.left} body={t("changes.allReviewed.body")} />;
  }
  return groups.map((group) => (
    <Revealed key={group.key} on={group.files.some(({ path }) => path === target.path)}>
      <GroupTray group={group} review={review} />
    </Revealed>
  ));
}
