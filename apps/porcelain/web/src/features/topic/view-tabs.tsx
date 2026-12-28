import type { TopicDetail } from "@porcelain/contracts";
import { Link } from "@tanstack/react-router";
import { sampleTopicId } from "@/features/sample/sample-client.ts";
import { useLanguage } from "@/language.tsx";
import { BookOpenIcon } from "@/ui/icons.ts";
import { useTwoPanes } from "./panes.ts";
import { shownIn, usePlace } from "./place.ts";
import { viewNames, views } from "./views.ts";

const sampleViews = ["review", "history"] as const;

const openTab =
  "relative flex items-center text-sm font-semibold after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:rounded-full after:bg-foreground";
const otherTab =
  "flex items-center text-sm font-medium text-muted-foreground transition-colors hover:text-foreground";

export function ViewTabs({ detail }: { detail: TopicDetail }) {
  const { t } = useLanguage();
  const { topicId, view: open } = usePlace();
  return (
    <nav
      aria-label={t("topic.views")}
      className="flex h-11 shrink-0 items-stretch gap-5 border-b px-4 wide:px-5"
    >
      {(topicId === sampleTopicId ? sampleViews : views).map((view) => (
        <Link
          key={view}
          to="/topics/$topicId/$view"
          params={{ topicId, view }}
          aria-current={view === open ? "page" : undefined}
          className={view === open ? openTab : otherTab}
        >
          {t(viewNames[view])}
        </Link>
      ))}
      {detail.explainers.length > 0 ? <BriefingLink /> : null}
    </nav>
  );
}

function BriefingLink() {
  const { t } = useLanguage();
  const { topicId, view, place, kept } = usePlace();
  const beside = useTwoPanes();
  const shows = shownIn(place);
  const isOpen = view === "review" && (shows === "briefing" || (beside && shows === undefined));
  return (
    <Link
      to="/topics/$topicId/$view"
      params={{ topicId, view: "review" }}
      search={{ ...kept, briefing: "open", proof: "open" }}
      aria-current={isOpen ? "true" : undefined}
      className="my-auto ml-auto flex h-7 shrink-0 items-center gap-1.5 rounded-full border border-edge px-3 text-xs font-medium transition-colors hover:bg-hover aria-[current=true]:border-celadon aria-[current=true]:bg-celadon-soft aria-[current=true]:text-celadon-ink"
    >
      <BookOpenIcon aria-hidden="true" className="size-3.5" />
      {t("briefing.title")}
    </Link>
  );
}
