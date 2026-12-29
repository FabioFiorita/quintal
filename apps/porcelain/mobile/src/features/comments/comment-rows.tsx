import type { Comment } from "@porcelain/contracts";
import { View } from "react-native";
import { useLanguage } from "../../language.ts";
import { NoteRow, Rows } from "../../ui/index.ts";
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
    <View accessibilityLabel={t("comment.all")}>
      <Rows>
        {comments.map((comment) => (
          <NoteRow
            key={comment.id}

            {...wordsOf(comment)}
            onPress={() => onOpen(comment.id)}
          />
        ))}
      </Rows>
    </View>
  );
}
