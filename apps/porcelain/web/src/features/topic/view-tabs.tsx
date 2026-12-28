import { Link } from "@tanstack/react-router";
import { sampleTopicId } from "@/features/sample/sample-client.ts";
import { useLanguage } from "@/language.tsx";
import { usePlace } from "./place.ts";
import { viewNames, views } from "./views.ts";

const sampleViews = ["review", "history"] as const;

const openTab =
  "relative flex items-center text-sm font-semibold after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:rounded-full after:bg-foreground";
const otherTab =
  "flex items-center text-sm font-medium text-muted-foreground transition-colors hover:text-foreground";

export function ViewTabs() {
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
    </nav>
  );
}
