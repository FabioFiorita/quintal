import { commentsOnBrief, useMedia } from "@porcelain/client";
import {
  explainerMessageSchema,
  explainerSelectionSchema,
  type ExplainerTheme,
  type TopicDetail,
} from "@porcelain/contracts";
import { useState } from "react";
import { View } from "react-native";
import { useLanguage } from "../../language.ts";
import { Bar, Button, Capped, LivePage, Text, useDark } from "../../ui/index.ts";
import { CommentRows } from "../comments/comment-rows.tsx";
import { useProofComments } from "../comments/open-comment.ts";
import { Loaded } from "../loaded.tsx";
import { usePlace } from "../topic/place.ts";

export function BriefingPage({
  page,
  detail: { topic, claims, comments: every },
}: {
  page: TopicDetail["explainers"][number];
  detail: TopicDetail;
}) {
  const { t } = useLanguage();
  const { prove } = usePlace();
  const { read, write } = useProofComments();
  const [selected, setSelected] = useState("");
  const { kind } = page;
  const comments = commentsOnBrief(every, kind);
  const ticket = useMedia(topic.id);
  const theme: ExplainerTheme = { porcelain: "theme", theme: useDark() ? "dark" : "light" };
  const [firstTheme] = useState(theme.theme);

  const hear = (data: unknown) => {
    const selection = explainerSelectionSchema.safeParse(data);
    if (selection.success) return setSelected(selection.data.words);
    const { data: asked } = explainerMessageSchema.safeParse(data);
    if (!asked) return;
    const briefing = "behind";
    if ("claim" in asked) {
      if (claims.some(({ id }) => id === asked.claim)) prove({ briefing, claim: asked.claim });
    } else if ("commit" in asked) prove({ briefing, commit: asked.commit, path: asked.path });
    else prove({ briefing, path: asked.path, from: asked.startLine, to: asked.endLine });
  };

  return (
    <View className="flex-1">
      {comments.length > 0 ? (
        <Capped>
          <CommentRows topicId={topic.id} comments={comments} onOpen={read} />
        </Capped>
      ) : null}
      <Loaded query={ticket}>
        {(path) => (
          <LivePage
            key={`${page.kind} ${page.updatedAt}`}
            folder={`${path}/explainer/${page.kind}/`}
            page={`${page.entry}?theme=${firstTheme}`}
            title={page.title}
            loading={t("phone.loading")}
            message={theme}
            onMessage={hear}
          />
        )}
      </Loaded>
      {selected ? (
        <Bar>
          <Text variant="quiet" lines={2}>
            {t("comment.about.words", { words: selected })}
          </Text>
          <Button
            label={t("claim.comment")}
            onPress={() => write({ on: "brief", kind, quote: selected })}
          />
        </Bar>
      ) : null}
    </View>
  );
}
