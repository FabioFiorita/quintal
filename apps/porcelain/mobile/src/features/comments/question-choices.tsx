import { useIsComputerOff, useWriting } from "@porcelain/client";
import type { Comment } from "@porcelain/contracts";
import { useState } from "react";
import { View } from "react-native";
import { Button, useLanguage } from "../../ui/index.ts";
import { Failure } from "../loaded.tsx";

export function QuestionChoices({ comment }: { comment: Comment }) {
  const { t } = useLanguage();
  const { id, topicId, target, choices, recommended } = comment;
  const isOff = useIsComputerOff(topicId);
  const { saving, error, send } = useWriting(topicId);
  const [pressed, setPressed] = useState<string>();
  if (isOff) return null;
  return (
    <View className="gap-2">
      {error ? <Failure error={error} /> : null}
      {choices?.map((body) => (
        <Button
          key={body}
          kind={body === recommended ? "primary" : "secondary"}
          label={body === recommended ? `${body} (${t("question.recommended")})` : body}
          loading={saving && pressed === body}
          disabled={saving}
          onPress={() => {
            setPressed(body);
            send({ commentId: id, target, body }, () => {});
          }}
        />
      ))}
    </View>
  );
}
