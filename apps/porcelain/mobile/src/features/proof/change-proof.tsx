import {
  citedAt,
  commentsOnFile,
  type FileGroup,
  fileWords,
  surpriseAt,
  useComments,
  useSince,
} from "@porcelain/client";
import type { ChangedFile, ChangeScope, Claim } from "@porcelain/contracts";
import { useLanguage } from "../../language.ts";
import {
  Bar,
  Button,
  Capped,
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
import { OrLinesBar } from "../comments/chosen-lines.tsx";
import { CommentRows } from "../comments/comment-rows.tsx";
import { useProofComments } from "../comments/open-comment.ts";
import { Failure, Loaded } from "../loaded.tsx";
import { usePlace } from "../topic/place.ts";
import { Banner, PathLine } from "./banner.tsx";
import { FileDiff } from "./file-diff.tsx";
import { FileText } from "./file-text.tsx";
import { SinceChoice } from "./since-choice.tsx";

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
  const { target } = usePlace();
  const { read, write } = useProofComments();
  const comments = commentsOnFile(useComments(topicId), path);
  const since = useSince(
    { topicId, scope, path, comment: target.comment },
    target.from !== undefined,
  );
  const isSince = since?.look === "since";
  return (
    <Loaded query={review.query}>
      {({ files, groups, related }) => {
        const file = files.find((one) => one.path === path);
        if (!file) return <Quiet title={t("failure.notFound")} />;
        const shown = review.byChange ? review.groupAt(path) : undefined;
        const group = groups.find(({ paths }) => paths.includes(path));
        const claim = claims.find(({ id }) => id === group?.claimId);
        const surprise = surpriseAt({ related }, target);
        const cited = citedAt(target, surprise?.why);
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
              {file.moved === "same" ? null : <LineCounts {...(isSince ? since : file)} />}
              <IconPress
                glyph="comment"
                label={t("comment.onFile")}
                onPress={() => write({ on: "topic", path })}
              />
            </PathLine>
            <MovedFrom file={file} />
            {since ? <SinceChoice {...since} /> : null}
            {surprise ? (
              <Strip look="amber">
                <View fill>
                  <Words size="small">{surprise.why}</Words>
                </View>
              </Strip>
            ) : null}
            {comments.length > 0 ? (
              <Capped>
                <CommentRows topicId={topicId} comments={comments} onOpen={read} />
              </Capped>
            ) : null}
            <View fill>
              {file.moved === "same" ? (
                <FileText topicId={topicId} path={path} cited={cited} room={false} />
              ) : (
                <FileDiff
                  topicId={topicId}
                  scope={scope}
                  path={path}
                  cited={cited}
                  since={isSince ? since.patched : undefined}
                  room={false}
                />
              )}
            </View>
            <OrLinesBar>
              <ReviewBar review={review} file={file} group={shown} />
            </OrLinesBar>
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
  const at = review.files.findIndex((one) => one.path === path);
  const show = (next: ChangedFile | undefined) =>
    next && choose({ scope: review.scope, path: next.path });
  const go = (marked: readonly ChangedFile[]) => {
    const next = review.nextAfter(path, marked);
    if (next) show(next);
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
        <IconPress
          glyph="previous"
          label={t("changes.previous")}
          disabled={at <= 0}
          onPress={() => show(review.files[at - 1])}
        />
        <IconPress
          glyph="next"
          label={t("changes.next")}
          disabled={at === review.files.length - 1}
          onPress={() => show(review.files[at + 1])}
        />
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
