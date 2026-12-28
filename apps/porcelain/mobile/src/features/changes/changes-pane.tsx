import type { FileGroup } from "@porcelain/client";
import {
  type ChangedFile,
  type ChangeScope,
  type Claim,
  folderOf,
  nameOf,
  type TopicDetail,
} from "@porcelain/contracts";
import { useState } from "react";
import { useLanguage } from "../../language.ts";
import {
  Card,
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
import { useCounts } from "../counts.ts";
import { Failure, Loaded } from "../loaded.tsx";
import { usePlace } from "../topic/place.ts";
import { LineCounts } from "./line-counts.tsx";
import { useReview } from "./use-review.ts";

export function ChangesPane({ detail: { topic, claims } }: { detail: TopicDetail }) {
  const { t } = useLanguage();
  const { target } = usePlace();
  const [scope, setScope] = useState<ChangeScope>(target.scope ?? "topic");
  const review = useReview(topic.id, scope);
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

type Review = ReturnType<typeof useReview>;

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
  const [shown, setShown] = useState<"all" | "left">("all");
  const groups = review.groupsShown(shown);
  return (
    <>
      <Progress review={review} />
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
      {groups.length === 0 ? (
        <Quiet title={t("changes.allReviewed")} body={t("changes.allReviewed.body")} />
      ) : null}
      {groups.map((group) => (
        <Group
          key={group.key}
          group={group}
          claim={claims.find(({ id }) => id === group.claimId)}
          scope={scope}
          onMark={review.mark}
        />
      ))}
    </>
  );
}

function Progress({ review: { all, left } }: { review: Review }) {
  const { t } = useLanguage();
  const counts = useCounts();
  const total = (key: "additions" | "deletions") => all.reduce((sum, file) => sum + file[key], 0);
  const progress = t("changes.progress", {
    done: counts.format(all.length - left),
    total: counts.format(all.length),
  });
  return (
    <View gap="small">
      <Words size="large" face="heading" heading live>
        {left === 0 ? t("changes.allReviewed") : counts.left(left)}
      </Words>
      <Meter value={all.length - left} most={all.length} label={progress} />
      <View layout="row" gap="regular">
        <View fill>
          <Words size="small" tone="quiet">
            {progress}
          </Words>
        </View>
        <LineCounts additions={total("additions")} deletions={total("deletions")} />
      </View>
    </View>
  );
}

function Group({
  group: { title, files },
  claim,
  scope,
  onMark,
}: {
  group: FileGroup;
  claim: Claim | undefined;
  scope: ChangeScope;
  onMark: Review["mark"];
}) {
  const { t } = useLanguage();
  const { target, prove, beside } = usePlace();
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
          onPress={() => onMark(files, !done)}
        />
      </View>
      {files.map((file) => (
        <FileRow
          key={file.path}
          file={file}
          selected={beside && target.path === file.path}
          onOpen={() => prove({ scope, path: file.path })}
          onMark={() => onMark([file], !file.reviewed)}
        />
      ))}
    </View>
  );
}

const kinds = {
  added: "changes.added",
  untracked: "changes.untracked",
  deleted: "changes.deleted",
  renamed: "changes.renamed",
} as const;

function FileRow({
  file,
  selected,
  onOpen,
  onMark,
}: {
  file: ChangedFile;
  selected: boolean;
  onOpen: () => void;
  onMark: () => void;
}) {
  const { t } = useLanguage();
  const { path, status, reviewed } = file;
  return (
    <View layout="row">
      <View fill>
        <Card
          look={selected ? "chosen" : "plain"}
          label={path}
          selected={selected}
          onPress={onOpen}
        >
          <View>
            <View layout="row" gap="regular">
              <View fill>
                <Words
                  size="small"
                  face="mono"
                  tone={reviewed ? "quiet" : "text"}
                  lines={1}
                  cut="middle"
                >
                  {nameOf(path)}
                </Words>
              </View>
              <LineCounts {...file} />
            </View>
            <View layout="row" gap="regular">
              <View fill>
                <Words size="tiny" tone="quiet" lines={1} cut="head">
                  {folderOf(path)}
                </Words>
              </View>
              {status === "modified" ? null : (
                <Words size="tiny" tone="quiet">
                  {t(kinds[status])}
                </Words>
              )}
            </View>
          </View>
        </Card>
      </View>
      <ReviewCircle
        checked={reviewed}
        label={t("changes.reviewed.file", { path })}
        onPress={onMark}
      />
    </View>
  );
}
