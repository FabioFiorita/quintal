import { storyOf } from "@porcelain/client";
import type { Changes, TopicDetail } from "@porcelain/contracts";
import { useLanguage } from "@/language.tsx";

export function Story({ detail, related }: { detail: TopicDetail; related: Changes["related"] }) {
  const { t } = useLanguage();
  const { why, now } = storyOf(detail, related);
  if (!why && !now) return null;
  return (
    <section
      aria-label={t("story.title")}
      className="flex flex-col gap-1 px-4.5 pt-1 pb-0.5 text-base/6 text-pretty"
    >
      {why ? <p className="text-muted-foreground">{why}</p> : null}
      {now ? <p>{now}</p> : null}
    </section>
  );
}
