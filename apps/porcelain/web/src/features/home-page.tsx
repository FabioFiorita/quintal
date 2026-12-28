import { useProjects, useTopics } from "@porcelain/client";
import { useMediaQuery } from "@quintal/ui/web";
import { Navigate } from "@tanstack/react-router";
import { Loaded } from "@/features/loaded.tsx";
import { useLanguage } from "@/language.tsx";
import { Quiet } from "@/ui/notice.tsx";
import { sidebarFits } from "./sidebar/sidebar-button.tsx";
import { Sidebar } from "./sidebar/sidebar.tsx";

const newest = <Item extends { updatedAt: string }>(items: readonly Item[]) =>
  items.reduce<Item | undefined>(
    (latest, item) => (latest && latest.updatedAt >= item.updatedAt ? latest : item),
    undefined,
  );

export function HomePage() {
  const fits = useMediaQuery(sidebarFits);
  if (!fits) return <Sidebar />;
  return <LatestTopic />;
}

function LatestTopic() {
  const topics = useTopics();
  return (
    <main className="h-full py-2 pr-2">
      <div className="flex h-full overflow-y-auto rounded-xl border bg-paper">
        <Loaded query={topics}>
          {(all) => {
            const topic = newest(all);
            return topic ? (
              <Navigate
                to="/topics/$topicId/$view"
                params={{ topicId: topic.id, view: "explainer" }}
                replace
              />
            ) : (
              <NoTopics />
            );
          }}
        </Loaded>
      </div>
    </main>
  );
}

function NoTopics() {
  const { t } = useLanguage();
  const { data: projects } = useProjects();
  return (
    <Quiet title={t(projects?.length === 0 ? "home.noProjects.title" : "home.noTopics.title")}>
      <p className="text-base text-muted-foreground">
        {t(projects?.length === 0 ? "home.noProjects.body" : "home.noTopics.body")}
      </p>
    </Quiet>
  );
}
