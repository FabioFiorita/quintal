import { isArchived, useTopics } from "@porcelain/client";
import type { ListedTopic } from "@porcelain/contracts";
import { Navigate } from "@tanstack/react-router";
import { Loaded } from "@/features/loaded.tsx";
import { useLanguage } from "@/language.tsx";
import { Quiet } from "@/ui/notice.tsx";
import { HandOver } from "./hand-over.tsx";
import { useSidebarFits } from "./sidebar/dock.ts";
import { Sidebar } from "./sidebar/sidebar.tsx";

const newest = <Item extends { updatedAt: string }>(items: readonly Item[]) =>
  items.reduce<Item | undefined>(
    (latest, item) => (latest && latest.updatedAt >= item.updatedAt ? latest : item),
    undefined,
  );

export function HomePage() {
  return <Loaded query={useTopics()}>{(topics) => <Landing topics={topics} />}</Loaded>;
}

function Landing({ topics }: { topics: readonly ListedTopic[] }) {
  const { t } = useLanguage();
  const fits = useSidebarFits();
  if (!fits) return <Sidebar />;
  const topic = newest(topics.filter((one) => !isArchived(one)));
  if (topic) {
    return <Navigate to="/topics/$topicId/review" params={{ topicId: topic.id }} replace />;
  }
  return (
    <main className="flex h-full overflow-y-auto">
      <Quiet title={t("home.none")}>
        <HandOver />
      </Quiet>
    </main>
  );
}
