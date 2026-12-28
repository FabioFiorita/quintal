import { Link } from "@tanstack/react-router";
import { useTwoPanes } from "@/features/topic/panes.ts";
import { shownIn, usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { BookOpenIcon } from "@/ui/icons.ts";

export function BriefingLink() {
  const { t } = useLanguage();
  const { topicId, place, kept } = usePlace();
  const beside = useTwoPanes();
  const shows = shownIn(place);
  const isOpen = shows === "briefing" || (beside && shows === undefined);
  return (
    <Link
      to="/topics/$topicId/review"
      params={{ topicId }}
      search={{ ...kept, briefing: "open", proof: "open" }}
      aria-current={isOpen ? "true" : undefined}
      className="flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-edge px-3 text-xs font-medium transition-colors hover:bg-hover aria-[current=true]:border-celadon aria-[current=true]:bg-celadon-soft aria-[current=true]:text-celadon-ink"
    >
      <BookOpenIcon aria-hidden="true" className="size-3.5" />
      {t("briefing.title")}
    </Link>
  );
}
