import { commentsOnBrief, useMedia } from "@porcelain/client";
import {
  explainerMessageSchema,
  explainerSelectionSchema,
  type ExplainerTheme,
  type TopicDetail,
} from "@porcelain/contracts";
import { useState } from "react";
import { useAppearance } from "@/appearance.ts";
import { ProofDiscussion } from "@/features/comments/proof-discussion.tsx";
import { Loaded } from "@/features/loaded.tsx";
import { usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { SandboxedPage } from "@/ui/sandboxed-page.tsx";

export function BriefingPage({
  page,
  detail: { topic, claims, comments },
}: {
  page: TopicDetail["explainers"][number];
  detail: TopicDetail;
}) {
  const { t } = useLanguage();
  const { show } = usePlace();
  const [selected, setSelected] = useState("");
  const [quote, setQuote] = useState<string>();
  const { kind } = page;
  const ticket = useMedia(topic.id);
  const { dark } = useAppearance();
  const [firstTheme] = useState(dark ? "dark" : "light");
  const theme: ExplainerTheme = { porcelain: "theme", theme: dark ? "dark" : "light" };

  const hear = (data: unknown) => {
    const selection = explainerSelectionSchema.safeParse(data);
    if (selection.success) return setSelected(selection.data.words);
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
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1">
        <Loaded query={ticket}>
          {(path) => (
            <SandboxedPage
              key={`${kind} ${page.updatedAt}`}
              src={`${path}/explainer/${kind}/${page.entry}?theme=${firstTheme}`}
              title={page.title}
              message={theme}
              onMessage={hear}
            />
          )}
        </Loaded>
      </div>
      <ProofDiscussion
        comments={commentsOnBrief(comments, kind)}
        draft="brief"
        target={{ on: "brief", kind, quote: quote ?? selected }}
        writing={quote !== undefined}
        onWriting={(open) => setQuote(open ? selected : undefined)}
        hint={quote === undefined ? undefined : <Quote words={quote} />}
        headed={({ target }) => (target.on === "brief" ? <Quote words={target.quote} /> : null)}
        hideStart={selected === "" || quote !== undefined}
      >
        <p className="min-w-0 flex-1 truncate text-muted-foreground">
          {t("comment.about.words", { words: selected })}
        </p>
      </ProofDiscussion>
    </div>
  );
}

function Quote({ words }: { words: string }) {
  const { t } = useLanguage();
  return (
    <blockquote className="line-clamp-3 text-muted-foreground">
      {t("comment.about.words", { words })}
    </blockquote>
  );
}
