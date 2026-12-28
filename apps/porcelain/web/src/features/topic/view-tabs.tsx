import type { TopicDetail } from "@porcelain/contracts";
import { Link } from "@tanstack/react-router";
import { sampleTopicId } from "@/features/sample/sample-client.ts";
import { useLanguage } from "@/language.tsx";
import { reveal } from "@/ui/reveal.ts";
import { usePlace } from "./place.ts";
import { viewNames, type View } from "./views.ts";

const review = ["explainer", "claims", "evidence"] as const;
const code = ["changes", "files", "history"] as const;

const openTab =
  "relative flex items-center text-sm font-semibold whitespace-nowrap after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:rounded-full after:bg-foreground";
const otherTab =
  "flex items-center text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground";

const sampleViews = ({ explainers, evidence }: TopicDetail): readonly View[] => [
  ...(explainers.length > 0 ? ["explainer" as const] : []),
  "claims",
  ...(evidence.length > 0 ? ["evidence" as const] : []),
];

export function ViewTabs({ detail }: { detail: TopicDetail }) {
  const { t } = useLanguage();
  const isSample = usePlace().topicId === sampleTopicId;
  return (
    <div className="@container shrink-0 border-b">
      <div className="flex h-11 items-stretch gap-2.5 overflow-x-auto px-3.5 [scrollbar-width:none] @xl:gap-4 wide:px-4 @xl:px-5">
        <Group label={t("view.review")} views={isSample ? sampleViews(detail) : review} />
        <span aria-hidden="true" className="my-3 w-px shrink-0 bg-edge" />
        <Group label={t("view.code")} views={isSample ? ["changes"] : code} />
      </div>
    </div>
  );
}

function Group({ label, views }: { label: string; views: readonly View[] }) {
  const { t } = useLanguage();
  const { topicId, view: open } = usePlace();
  return (
    <nav aria-label={label} className="flex shrink-0 gap-2.5 @xl:gap-4">
      {views.map((view) => (
        <Link
          key={view}
          ref={view === open ? reveal : undefined}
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
