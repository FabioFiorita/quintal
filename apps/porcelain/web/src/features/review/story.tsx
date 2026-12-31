import { sizeWords } from "@porcelain/client";
import type { Changes, TopicDetail } from "@porcelain/contracts";
import { useLanguage } from "@/language.tsx";

export function Story({ detail: { topic }, changes }: { detail: TopicDetail; changes?: Changes }) {
  const language = useLanguage();
  const size = changes && sizeWords(language, changes);
  const { why, now } = topic.story ?? {};
  if (!why && !now && !size) return null;
  return (
    <section
      aria-label={language.t("story.title")}
      className="flex flex-col gap-1 px-4.5 pt-1 pb-0.5 text-base/6 text-pretty"
    >
      {why ? <p className="text-muted-foreground">{why}</p> : null}
      {now ? <p>{now}</p> : null}
      {size ? <p className="text-sm text-muted-foreground tabular-nums">{size}</p> : null}
    </section>
  );
}
