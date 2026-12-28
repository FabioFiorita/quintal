import type { ChangeScope, Claim } from "@porcelain/contracts";
import { useLanguage } from "../../language.ts";
import { Bar, Button, Even, Note, Quiet, View, Words } from "../../ui/index.ts";
import { LineCounts } from "../changes/line-counts.tsx";
import { useReview, type Review } from "../changes/use-review.ts";
import { useCounts } from "../counts.ts";
import { Failure, Loaded } from "../loaded.tsx";
import { usePlace } from "../topic/place.ts";
import { Banner, PathLine } from "./banner.tsx";
import { FileDiff } from "./file-diff.tsx";

export function ChangeProof({
  claims,
  topicId,
  scope,
  path,
}: {
  claims: readonly Claim[];
  topicId: string;
  scope: ChangeScope;
  path: string;
}) {
  const { t } = useLanguage();
  const review = useReview(topicId, scope, path);
  return (
    <Loaded query={review.query}>
      {({ files, groups }) => {
        const file = files.find((one) => one.path === path);
        if (!file) return <Quiet title={t("failure.notFound")} />;
        const group = groups.find(({ paths }) => paths.includes(path));
        const claim = claims.find(({ id }) => id === group?.claimId);
        return (
          <>
            {review.relatedTitle ? (
              <Banner why={t("proof.change.related")} title={review.relatedTitle} />
            ) : (
              <Banner
                why={t(claim ? "proof.change.claim" : "proof.change")}
                title={claim?.title ?? group?.title ?? path}
                mark={claim?.status}
              />
            )}
            <PathLine path={path}>
              <LineCounts {...file} />
            </PathLine>
            <View fill>
              <FileDiff topicId={topicId} scope={scope} path={path} room={false} />
            </View>
            <ReviewBar review={review} scope={scope} path={path} reviewed={file.reviewed} />
          </>
        );
      }}
    </Loaded>
  );
}

function ReviewBar({
  review,
  scope,
  path,
  reviewed,
}: {
  review: Review;
  scope: ChangeScope;
  path: string;
  reviewed: boolean;
}) {
  const { t } = useLanguage();
  const counts = useCounts();
  const { choose, back, beside } = usePlace();
  const next = review.nextAfter(path);
  const go = () => {
    if (next) choose({ scope, path: next.path });
    else if (!beside) back();
  };
  const mark = () => {
    review.mark(
      review.all.filter((file) => file.path === path),
      !reviewed,
    );
    if (!reviewed) go();
  };
  return (
    <Bar>
      {review.problem ? (
        <Note>
          <Failure error={review.problem} />
        </Note>
      ) : null}
      <Words size="small" tone="quiet" center>
        {review.left === 0 ? t("changes.allReviewed") : counts.left(review.left)}
      </Words>
      <Even>
        <Button
          kind={reviewed ? "secondary" : "primary"}
          size="compact"
          label={t(reviewed ? "changes.unmark" : "changes.mark")}
          onPress={mark}
        />
        {next ? (
          <Button kind="secondary" size="compact" label={t("changes.next")} onPress={go} />
        ) : null}
      </Even>
    </Bar>
  );
}
