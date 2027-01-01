import { failureWords, useProjects, useTopics } from "@porcelain/client";
import { useGlobalSearchParams, useRouter } from "expo-router";
import { NotLoaded, Side, useLanguage } from "../../ui/index.ts";
import { ProjectRows } from "./project-rows.tsx";
import { TopicList } from "./topic-list.tsx";
import { WithoutReview } from "./without-review.tsx";

export function Sidebar({ onOpened }: { onOpened: () => void }) {
  const { t } = useLanguage();
  const router = useRouter();
  const { topicId, projectId } = useGlobalSearchParams<{ topicId?: string; projectId?: string }>();
  const projects = useProjects();
  const topics = useTopics();
  const leave = () => {
    onOpened();
    if (router.canDismiss()) router.dismissAll();
  };
  const open = (id: string) => {
    leave();
    router.navigate({ pathname: "/topics/[topicId]", params: { topicId: id } });
  };
  return (
    <Side title={t("sidebar.title")}>
      {projects.data && topics.data ? (
        <>
          <ProjectRows topicId={topicId} projectId={projectId} onLeave={leave} />
          <WithoutReview onOpen={open} />
          <TopicList projects={projects.data} topics={topics.data} open={topicId} onOpen={open} />
        </>
      ) : (
        <NotLoaded
          loads={[projects, topics]}
          label={t("phone.loading")}
          notSaved={t("unreachable.title")}
          problem={(error) => t(failureWords(error).word)}
        />
      )}
    </Side>
  );
}
