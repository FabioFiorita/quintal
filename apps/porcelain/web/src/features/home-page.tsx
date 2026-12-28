import { useProjects, useTopics } from "@porcelain/client";
import type { ListedTopic, Project } from "@porcelain/contracts";
import { useMediaQuery } from "@quintal/ui/web";
import { Link, Navigate } from "@tanstack/react-router";
import { Loaded } from "@/features/loaded.tsx";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { Quiet } from "@/ui/notice.tsx";
import { SampleLink, ToSample } from "./sample/sample-link.tsx";
import { sidebarFits } from "./sidebar/sidebar-button.tsx";
import { Sidebar } from "./sidebar/sidebar.tsx";
import { useIntroduced } from "./welcome/introduced.ts";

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
  const fits = useMediaQuery(sidebarFits);
  const [introduced] = useIntroduced();
  if (projects.length === 0 && introduced === "no") return <ToSample />;
  if (!fits) return <Sidebar />;
  const topic = newest(topics);
  if (topic) {
    return (
      <Navigate
        to="/topics/$topicId/$view"
        params={{ topicId: topic.id, view: "explainer" }}
        replace
      />
    );
  }
  const project = newest(projects);
  return (
    <main className="h-full py-2 pr-2">
      <div className="flex h-full overflow-y-auto rounded-xl border bg-paper">
        <Quiet title={t(project ? "home.noTopics.title" : "home.noProjects.title")}>
          <p className="text-base text-muted-foreground">
            {t(project ? "home.noTopics.body" : "home.noProjects.body")}
          </p>
          <Button
            variant="default"
            render={
              project ? (
                <Link to="/welcome" search={{ step: "question", project: project.id }} />
              ) : (
                <Link to="/welcome" />
              )
            }
          >
            {t(project ? "home.ask" : "welcome.repository")}
          </Button>
          <SampleLink className="text-muted-foreground underline underline-offset-4 hover:text-foreground" />
        </Quiet>
      </div>
    </main>
  );
}
