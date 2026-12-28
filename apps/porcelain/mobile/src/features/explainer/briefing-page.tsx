import { useMedia } from "@porcelain/client";
import {
  explainerMessageSchema,
  type ExplainerTheme,
  type TopicDetail,
} from "@porcelain/contracts";
import { useState } from "react";
import { useLanguage } from "../../language.ts";
import { LivePage, useDark, View } from "../../ui/index.ts";
import { Loaded } from "../loaded.tsx";
import { usePlace } from "../topic/place.ts";

export function BriefingPage({
  page,
  detail: { topic, claims },
}: {
  page: TopicDetail["explainers"][number];
  detail: TopicDetail;
}) {
  const { t } = useLanguage();
  const { prove } = usePlace();
  const ticket = useMedia(topic.id);
  const theme: ExplainerTheme = { porcelain: "theme", theme: useDark() ? "dark" : "light" };
  const [firstTheme] = useState(theme.theme);

  const hear = (data: unknown) => {
    const { data: asked } = explainerMessageSchema.safeParse(data);
    if (!asked) return;
    const briefing = "behind";
    if ("claim" in asked) {
      if (claims.some(({ id }) => id === asked.claim)) prove({ briefing, claim: asked.claim });
    } else if ("commit" in asked) prove({ briefing, commit: asked.commit, path: asked.path });
    else prove({ briefing, path: asked.path, from: asked.startLine, to: asked.endLine });
  };

  return (
    <View fill>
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
    </View>
  );
}
