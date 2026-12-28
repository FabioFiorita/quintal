import { useMedia } from "@porcelain/client";
import {
  explainerMessageSchema,
  type ExplainerTheme,
  type TopicDetail,
} from "@porcelain/contracts";
import { useState } from "react";
import { useAppearance } from "@/appearance.ts";
import { Loaded } from "@/features/loaded.tsx";
import { usePlace } from "@/features/topic/place.ts";
import { SandboxedPage } from "@/ui/sandboxed-page.tsx";

export function BriefingPage({
  page,
  detail: { topic, claims },
}: {
  page: TopicDetail["explainers"][number];
  detail: TopicDetail;
}) {
  const { show } = usePlace();
  const ticket = useMedia(topic.id);
  const { dark } = useAppearance();
  const [firstTheme] = useState(dark ? "dark" : "light");
  const theme: ExplainerTheme = { porcelain: "theme", theme: dark ? "dark" : "light" };

  const hear = (data: unknown) => {
    const { data: asked } = explainerMessageSchema.safeParse(data);
    if (!asked) return;
    const briefing = "behind";
    if ("claim" in asked) {
      if (claims.some(({ id }) => id === asked.claim)) show({ briefing, claim: asked.claim });
    } else if ("commit" in asked) show({ briefing, commit: asked.commit, path: asked.path });
    else {
      const { path, startLine, endLine } = asked;
      show({ briefing, path, from: startLine, to: endLine ?? startLine });
    }
  };

  return (
    <Loaded query={ticket}>
      {(path) => (
        <SandboxedPage
          key={`${page.kind} ${page.updatedAt}`}
          src={`${path}/explainer/${page.kind}/${page.entry}?theme=${firstTheme}`}
          title={page.title}
          message={theme}
          onMessage={hear}
        />
      )}
    </Loaded>
  );
}
