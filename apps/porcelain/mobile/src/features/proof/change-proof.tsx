import { type FileGroup, fileWords } from "@porcelain/client";
import type { ChangedFile, ChangeScope, Claim } from "@porcelain/contracts";
import { useLanguage } from "../../language.ts";
import {
  Bar,
  Button,
  Even,
  Glyph,
  IconPress,
  Note,
  Quiet,
  Strip,
  View,
  Words,
} from "../../ui/index.ts";
import { LineCounts } from "../changes/line-counts.tsx";
import { useReview, type Review } from "../changes/use-review.ts";
import { Failure, Loaded } from "../loaded.tsx";
import { usePlace } from "../topic/place.ts";
import { Banner, PathLine } from "./banner.tsx";
import { FileDiff } from "./file-diff.tsx";
import { FileText } from "./file-text.tsx";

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
  const review = useReview(scope);
  return (
    <Loaded query={review.query}>
      {({ files, groups }) => {
        const file = files.find((one) => one.path === path);
        if (!file) return <Quiet title={t("failure.notFound")} />;
        const shown = review.byChange ? review.groupAt(path) : undefined;
        const group = groups.find(({ paths }) => paths.includes(path));
        const claim = claims.find(({ id }) => id === group?.claimId);
        return (
          <>
            {shown?.title ? (
              <Banner why={t("proof.change.related")} title={shown.title} />
            ) : (
              <Banner
                why={t(claim ? "proof.change.claim" : "proof.change")}
                title={claim?.title ?? group?.title ?? path}
                mark={claim?.status}
              />
            )}
            <PathLine path={path}>
              {file.moved === "same" ? null : <LineCounts {...file} />}
            </PathLine>
            <MovedFrom file={file} />
            <View fill>
              {file.moved === "same" ? (
                <FileText topicId={topicId} path={path} cited={undefined} room={false} />
              ) : (
                <FileDiff topicId={topicId} scope={scope} path={path} room={false} />
              )}
            </View>
            <ReviewBar review={review} file={file} group={shown} />
          </>
        );
      }}
    </Loaded>
  );
}

function MovedFrom({ file }: { file: ChangedFile }) {
  const { from, proof } = fileWords(useLanguage(), file);
  if (!from) return null;
  return (
    <Strip look="sunk">
      {proof ? <Glyph name="shield" size={18} tone="celadon" /> : null}
      <View fill>
        {proof ? (
          <Words size="tiny" tone="celadon">
            {proof}
          </Words>
        ) : null}
        <Words size="tiny" tone="quiet">
          {from}
        </Words>
      </View>
    </Strip>
  );
}

function ReviewBar({
  review,
  file,
  group,
}: {
  review: Review;
  file: ChangedFile;
  group: FileGroup | undefined;
}) {
  const { t } = useLanguage();
  const { choose, back, beside } = usePlace();
  const { path, reviewed } = file;
  const go = (marked: readonly ChangedFile[]) => {
    const next = review.nextAfter(path, marked);
    if (next) choose({ scope: review.scope, path: next.path });
    else if (!beside) back();
  };
  const mark = () => {
    review.mark([file], !reviewed);
    if (!reviewed) go([file]);
  };
  const marksGroup = group !== undefined && !group.done;
  return (
    <Bar>
      {review.problem ? (
        <Note>
          <Failure error={review.problem} />
        </Note>
      ) : null}
      <View layout="row">
        <View fill>
          <Words size="small" tone="quiet">
            {review.words.left}
          </Words>
        </View>
        {review.nextAfter(path) ? (
          <IconPress glyph="next" label={t("changes.next")} onPress={() => go([])} />
        ) : null}
      </View>
      <Even>
        <Button
          kind={reviewed || marksGroup ? "secondary" : "primary"}
          size="compact"
          label={t(reviewed ? "changes.unmark" : "changes.mark")}
          onPress={mark}
        />
        {marksGroup ? (
          <Button
            size="compact"
            label={t("changes.group.mark")}
            onPress={() => {
              review.finish(group);
              go(group.every);
            }}
          />
        ) : null}
      </Even>
    </Bar>
  );
}
