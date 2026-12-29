import { patchedFile, placeComments, useChanges, useFileDiff } from "@porcelain/client";
import type { ChangedFile, Comment } from "@porcelain/contracts";
import { useLanguage } from "../../language.ts";
import { StatusText } from "../../ui/index.ts";

export function ChangedLines({ comment }: { comment: Comment }) {
  const { topicId, target } = comment;
  const files = useChanges(topicId, "topic").data?.files;
  const path = target.on === "lines" ? target.path : undefined;
  const file = files?.find((one) => one.path === path || one.oldPath === path);
  return file ? <Changed comment={comment} file={file} /> : null;
}

function Changed({ comment, file: { path, oldPath } }: { comment: Comment; file: ChangedFile }) {
  const { t } = useLanguage();
  const { data: diff } = useFileDiff(comment.topicId, "topic", path);
  const shown = diff && patchedFile(path, diff);
  if (!shown || "unshown" in shown) return null;
  const [placed] = placeComments([comment], shown.patched, oldPath);
  if (!placed?.changed) return null;
  return (
    <StatusText tone="amber">
      {t(placed.target.earlier ? "comment.removed" : "comment.changed")}
    </StatusText>
  );
}
