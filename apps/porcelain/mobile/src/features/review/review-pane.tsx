import type { ChangeScope, Topic, TopicDetail } from "@porcelain/contracts";
import { useApproval, useIsComputerOff } from "@porcelain/client";
import { useState } from "react";
import { Linking, View } from "react-native";
import { usePullRequestLook } from "../pull-request.ts";
import { EmptyState, Pill, Revealed, Scroll, Text, useLanguage } from "../../ui/index.ts";
import { GroupTray } from "../changes/group-tray.tsx";
import { type Review, useReview } from "../changes/use-review.ts";
import { WholeChange } from "../changes/whole-change.tsx";
import { ClaimsBar } from "../claims/claims-bar.tsx";
import { LiveNote } from "../live-note.tsx";
import { Failure, Loaded } from "../loaded.tsx";
import { ArchivedNote } from "../topic/archived-note.tsx";
import { ComputerNote } from "../topic/computer-note.tsx";
import { BranchNote } from "../topic/branch-note.tsx";
import { SetupCard } from "../project-setup.tsx";
import { ReviewSamples } from "../samples/review-samples.tsx";
import { usePlace } from "../topic/place.ts";
import { ApprovalBar, hasApprovalBar } from "./approval-bar.tsx";
import { Asking, Looked } from "./asking.tsx";
import { OtherFiles } from "./other-files.tsx";
import { FindFile, Progress, ReviewActions } from "./review-header.tsx";
import { Surprises } from "./surprises.tsx";
import { Story } from "./story.tsx";

export function ReviewPane({ detail }: { detail: TopicDetail }) {
  const { t } = useLanguage();
  const { target } = usePlace();
  const { topic, project } = detail;
  const approval = useApproval(useLanguage(), detail);
  const [scope, setScope] = useState<ChangeScope>(target.scope ?? "topic");
  const review = useReview(scope);
  const { find } = review;
  const isOff = useIsComputerOff(topic.id);
  return (
    <>
      <ReviewActions detail={detail} review={review} onScope={setScope} />
      <Scroll refresh={review.query.refetch}>
        <View className="flex-row flex-wrap items-center gap-3">
          <Text variant="quiet">{project.name}</Text>
          <PullRequest topic={topic} merged={detail.merged} />
        </View>
        <FindFile detail={detail} review={review} />
        <LiveNote />
        <ComputerNote projectId={project.id} />
        <ArchivedNote topic={topic} />
        <BranchNote topic={topic} />
        <Progress review={review} claims={detail.claims} />
        {review.problem ? <Failure error={review.problem} /> : null}
        {review.isAway ? (
          <>
            <Story detail={detail} />
            <WholeChange detail={detail} review={review} />
          </>
        ) : (
          <Loaded query={review.query}>
            {(changes) => {
              const { files, related } = changes;
              return (
                <>
                  {find ? null : <Story detail={detail} changes={changes} />}
                  {files.length === 0 && !find ? (
                    <EmptyState
                      title={t("changes.none")}
                      hint={t(scope === "topic" ? "changes.none.topic" : "changes.none.working")}
                    />
                  ) : (
                    <>
                      {related?.current || find || detail.merged ? null : (
                        <Asking detail={detail} isWritten={related !== null} />
                      )}
                      {find ? null : <SetupCard projectId={detail.project.id} />}
                      {find ? null : <Surprises detail={detail} related={related} scope={scope} />}
                      {find ? null : <ReviewSamples detail={detail} files={files} />}
                      <Groups review={review} />
                    </>
                  )}
                  {find ? (
                    <OtherFiles review={review} />
                  ) : (
                    <WholeChange detail={detail} review={review} />
                  )}
                  {find ? null : <Looked detail={detail} changes={changes} />}
                </>
              );
            }}
          </Loaded>
        )}
      </Scroll>
      {isOff ? null : <ClaimsBar detail={detail} last={!hasApprovalBar(approval)} />}
      <ApprovalBar detail={detail} approval={approval} />
    </>
  );
}

function Groups({ review }: { review: Review }) {
  const { t } = useLanguage();
  const { target } = usePlace();
  const { groups, find, words } = review;
  if (groups.length === 0) {
    return find ? null : <EmptyState title={words.left} hint={t("changes.allReviewed.body")} />;
  }
  return groups.map((group) => (
    <Revealed key={group.key} on={group.files.some(({ path }) => path === target.path)}>
      <GroupTray group={group} review={review} />
    </Revealed>
  ));
}

function PullRequest({ topic, merged }: { topic: Topic; merged: boolean }) {
  const { t } = useLanguage();
  const { prNumber, prUrl } = topic;
  const { tone, icon, says } = usePullRequestLook(topic, merged);
  if (!prNumber) return null;
  const number = `#${prNumber}`;
  if (!prUrl) return <Text variant="quiet">{number}</Text>;
  return (
    <Pill
      icon={icon}
      iconTone={tone}
      label={number}
      accessibilityLabel={[`${t("topic.openPullRequest")} ${number}`, says]
        .filter(Boolean)
        .join(", ")}
      onPress={() => void Linking.openURL(prUrl).catch(() => undefined)}
    />
  );
}
