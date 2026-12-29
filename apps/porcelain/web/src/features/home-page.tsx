import { isArchived, useProjects, useTopics } from "@porcelain/client";
import type { ListedTopic, Project } from "@porcelain/contracts";
import { Navigate } from "@tanstack/react-router";
import { Loaded } from "@/features/loaded.tsx";
import { useLanguage } from "@/language.tsx";
import { Quiet } from "@/ui/notice.tsx";
import { HandOver } from "./hand-over.tsx";
import { useIntroduced } from "./sample/introduced.ts";
import { SampleLink, ToSample } from "./sample/sample-link.tsx";
import { useSidebarFits } from "./sidebar/dock.ts";
import { Sidebar } from "./sidebar/sidebar.tsx";

const newest = <Item extends { updatedAt: string }>(items: readonly Item[]) =>
  items.reduce<Item | undefined>(
    (latest, item) => (latest && latest.updatedAt >= item.updatedAt ? latest : item),
    undefined,
  );

export function HomePage() {
  const projects = useProjects();
  const topics = useTopics();
  return (
    <Loaded query={projects}>
      {(added) => (
        <Loaded query={topics}>{(all) => <Landing projects={added} topics={all} />}</Loaded>
      )}
    </Loaded>
  );
}

function Landing({
  projects,
  topics,
}: {
  projects: readonly Project[];
  topics: readonly ListedTopic[];
}) {
  const { t } = useLanguage();
  const fits = useSidebarFits();
  const [introduced] = useIntroduced();
  if (projects.length === 0 && introduced === "no") return <ToSample />;
  if (!fits) return <Sidebar />;
  const topic = newest(topics.filter((one) => !isArchived(one)));
  if (topic) {
    return <Navigate to="/topics/$topicId/review" params={{ topicId: topic.id }} replace />;
  }
  return (
    <main className="h-full py-2 pr-2">
      <div className="flex h-full overflow-y-auto rounded-xl border bg-paper shadow-pane">
        <Quiet title={t("home.none")}>
          <HandOver />
          <SampleLink className="text-muted-foreground underline underline-offset-4 hover:text-foreground" />
        </Quiet>
      </div>
    </main>
  );
}
