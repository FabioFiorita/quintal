import type { FileGroup, shownFiles } from "@porcelain/client";
import type { ChangeScope, Claim, TopicDetail } from "@porcelain/contracts";
import { useState } from "react";
import { useLanguage } from "../../language.ts";
import {
  Meter,
  Note,
  Quiet,
  ReviewCircle,
  Scroll,
  Segments,
  StatusMark,
  View,
  Words,
} from "../../ui/index.ts";
import { Failure, Loaded } from "../loaded.tsx";
import { usePlace } from "../topic/place.ts";
import { LineCounts } from "./line-counts.tsx";
import { FileRow } from "./file-row.tsx";
import { RelatedGroups } from "./related-groups.tsx";
import { SupportingFiles } from "./supporting-files.tsx";
import { useReview, type Review } from "./use-review.ts";

export function ChangesPane({ detail: { topic, claims } }: { detail: TopicDetail }) {
  const { t } = useLanguage();
  const { target, beside } = usePlace();
  const [scope, setScope] = useState<ChangeScope>(target.scope ?? "topic");
  const review = useReview(topic.id, scope, beside ? target.path : undefined);
  return (
    <Scroll paper refresh={review.query.refetch}>
      <Segments
        tall
        label={t("changes.scope")}
        value={scope}
        onChange={setScope}
        options={[
          { value: "topic", label: t("changes.scope.topic") },
          { value: "working", label: t("changes.scope.working") },
        ]}
      />
      {review.problem ? (
        <Note>
          <Failure error={review.problem} />
        </Note>
      ) : null}
      <Loaded query={review.query}>
        {({ files }) =>
          files.length === 0 ? (
            <Quiet
              title={t("changes.none")}
              body={t(scope === "topic" ? "changes.none.topic" : "changes.none.working")}
            />
          ) : (
            <Files review={review} scope={scope} claims={claims} />
          )
        }
      </Loaded>
    </Scroll>
  );
}

function Files({
  review,
  scope,
  claims,
}: {
  review: Review;
  scope: ChangeScope;
  claims: readonly Claim[];
}) {
  const { t } = useLanguage();
  const [shown, setShown] = useState<(typeof shownFiles)[number]>("all");
  const groups = review.groupsShown(shown);
  return (
    <>
      <Progress review={review} />
      <Segments
        tall
        label={t("changes.organize")}
        value={review.order}
        onChange={review.organize}
        options={[
          { value: "related", label: t("changes.organize.related") },
          { value: "claims", label: t("changes.organize.claims") },
          { value: "folders", label: t("changes.organize.folders") },
        ]}
      />
      <View layout="row">
        <Segments
          label={t("changes.shown")}
          value={shown}
          onChange={setShown}
          options={[
            { value: "all", label: t("changes.shown.all") },
            { value: "left", label: t("changes.shown.left") },
          ]}
        />
      </View>
      <SupportingFiles review={review} />
      {groups.length === 0 ? (
        <Quiet title={review.words.left} body={t("changes.allReviewed.body")} />
      ) : review.order === "related" ? (
        <RelatedGroups groups={groups} review={review} scope={scope} />
      ) : (
        groups.map((group) => (
          <Group
            key={group.key}
            group={group}
            claim={claims.find(({ id }) => id === group.claimId)}
            scope={scope}
            review={review}
          />
        ))
      )}
    </>
  );
}

function Progress({ review: { inReview: files, left, words } }: { review: Review }) {
  return (
    <View gap="small">
      <Words size="large" face="heading" heading live>
        {words.left}
      </Words>
      <Meter value={files.length - left} most={files.length} label={words.progress} />
      <View layout="row" gap="regular">
        <View fill>
          <Words size="small" tone="quiet">
            {words.progress}
          </Words>
        </View>
        <LineCounts {...words.lines} />
      </View>
    </View>
  );
}

function Group({
  group: { title, files },
  claim,
  scope,
  review,
}: {
  group: FileGroup;
  claim: Claim | undefined;
  scope: ChangeScope;
  review: Review;
}) {
  const { t } = useLanguage();
  const done = files.every(({ reviewed }) => reviewed);
  return (
    <View>
      <View layout="row" gap="small">
        {claim ? <StatusMark mark={claim.status} size={16} /> : null}
        <View fill>
          <Words size="small" face="strong" tone="quiet" lines={2} heading>
            {title}
          </Words>
        </View>
        <ReviewCircle
          checked={done}
          label={t("changes.reviewed.group", { title })}
          onPress={() => review.mark(files, !done)}
        />
      </View>
      {files.map((file) => (
        <FileRow key={file.path} file={file} scope={scope} review={review} />
      ))}
    </View>
  );
}
