import { useLanguage } from "../../language.ts";
import { Badge } from "../../ui/index.ts";
import { useUnfinished } from "./drafts.ts";
import { useCommentSheet } from "./open-comment.ts";

export function Unfinished({ topicId }: { topicId: string }) {
  const { t } = useLanguage();
  const { read, resume } = useCommentSheet();
  const last = useUnfinished(topicId).at(-1);
  if (!last) return null;
  const { id, target, body } = last;
  return (
    <Badge
      glyph="edit"
      label={t("comment.draft")}
      accessibilityLabel={`${t("comment.draft")}: ${body}`}
      onPress={() => (target ? resume(topicId, id) : read(topicId, [id]))}
    />
  );
}
