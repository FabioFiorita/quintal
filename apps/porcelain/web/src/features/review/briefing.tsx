import { briefingOf } from "@porcelain/client";
import type { TopicDetail } from "@porcelain/contracts";
import { useDates } from "@/features/counts.ts";
import { useTwoPanes } from "@/features/topic/panes.ts";
import { usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { ArrowRightIcon, BookOpenIcon } from "@/ui/icons.ts";

export function Briefing({ detail }: { detail: TopicDetail }) {
  const { t } = useLanguage();
  const dates = useDates();
  const wide = useTwoPanes();
  const { place, show } = usePlace();
  const { summary } = detail.topic;
  const briefing = briefingOf(t, detail);
  if (!briefing) {
    return summary ? <p className="px-3 pt-1 pb-1 text-base text-pretty">{summary}</p> : null;
  }
  const { page, heading, body, writer, revision, earlier } = briefing;
  const { claim, path, evidence, commit } = place;
  const isOpen = wide && !(claim ?? path ?? evidence ?? commit);
  return (
    <button
      type="button"
      aria-current={isOpen ? "true" : undefined}
      onClick={() => show({ scope: place.scope, briefing: "open" })}
      className={`group flex w-full items-start gap-3.5 rounded-xl border p-3.5 text-left shadow-key transition-colors ${isOpen ? "border-celadon bg-raised" : "bg-raised hover:bg-hover"}`}
    >
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-celadon-soft text-celadon-ink">
        <BookOpenIcon aria-hidden="true" className="size-4.5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap gap-x-1.5 text-xs text-muted-foreground">
          <span className="font-medium text-celadon-ink">{t("briefing.title")}</span>
          <span>{writer}</span>
        </span>
        <span className="block font-heading text-base/6 font-semibold text-pretty">{heading}</span>
        {body ? (
          <span className="mt-0.5 line-clamp-2 text-pretty text-muted-foreground">{body}</span>
        ) : null}
        <span className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
          {revision ? <span>{revision}</span> : null}
          <span>{t("briefing.updated", { when: dates.day(page.updatedAt) })}</span>
          {earlier ? <span className="text-amber-ink">{t("briefing.earlier")}</span> : null}
        </span>
      </span>
      <ArrowRightIcon
        aria-hidden="true"
        className={`size-4 shrink-0 self-center ${isOpen ? "text-celadon-ink" : "text-muted-foreground group-hover:text-foreground"}`}
      />
    </button>
  );
}
