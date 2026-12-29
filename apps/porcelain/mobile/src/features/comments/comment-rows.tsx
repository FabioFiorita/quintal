import type { Comment } from "@porcelain/contracts";
import { useLanguage } from "../../language.ts";
import { NoteRow, View } from "../../ui/index.ts";
import { useNoteWords } from "./note-words.ts";

export function CommentRows({
  topicId,
  comments,
  onOpen,
}: {
  topicId: string;
  comments: readonly Comment[];
  onOpen: (id: string) => void;
}) {
  const { t } = useLanguage();
  const wordsOf = useNoteWords(topicId);
  if (comments.length === 0) return null;
  return (
    <View gap="small" label={t("comment.all")}>
      {comments.map((comment) => (
        <NoteRow
          key={comment.id}
          look="card"
          {...wordsOf(comment)}
          onPress={() => onOpen(comment.id)}
        />
      ))}
    </View>
  );
}
