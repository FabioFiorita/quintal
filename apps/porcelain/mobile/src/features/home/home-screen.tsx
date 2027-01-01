import {
  failureWords,
  useComputers,
  useProjects,
  useTopics,
  useWithoutReview,
} from "@porcelain/client";
import { useAccountAction } from "@quintal/auth/mobile";
import { useIsFocused, useRouter } from "expo-router";
import { View } from "react-native";
import {
  EmptyState,
  HeaderActions,
  NotLoaded,
  Scroll,
  useWhenReady,
  useWideScreen,
  useLanguage,
} from "../../ui/index.ts";
import { LinkFirst } from "../account/link-first.tsx";
import { LiveNote } from "../live-note.tsx";
import { Loaded } from "../loaded.tsx";
import { newest } from "./order.ts";
import { ProjectRows } from "./project-rows.tsx";
import { TopicList } from "./topic-list.tsx";
import { SidebarButton } from "./with-sidebar.tsx";
import { WithoutReview } from "./without-review.tsx";

export function HomeScreen() {
  const wide = useWideScreen();
  const account = useAccountAction();
  if (!wide) {
    return (
      <>
        <HeaderActions side="left" actions={[account]} />
        <Topics />
      </>
    );
  }
  return (
    <>
      <SidebarButton />
      <NewestTopic />
    </>
  );
}

function Topics() {
  const { t } = useLanguage();
  const router = useRouter();
  const computers = useComputers();
  const projects = useProjects();
  const topics = useTopics();
  const withoutReview = useWithoutReview();
  const refresh = () =>
    Promise.all([
      computers.refetch(),
      projects.refetch(),
      topics.refetch(),
      withoutReview.refetch(),
    ]);
  const open = (topicId: string) =>
    router.navigate({ pathname: "/topics/[topicId]", params: { topicId } });
  if (projects.data === undefined || topics.data === undefined) {
    return (
      <NotLoaded
        loads={[projects, topics]}
        label={t("phone.loading")}
        notSaved={t("unreachable.title")}
        problem={(error) => t(failureWords(error).word)}
      />
    );
  }
  if (topics.data.length === 0 && computers.data?.length === 0) {
    return (
      <Scroll refresh={refresh}>
        <LinkFirst />
      </Scroll>
    );
  }
  return (
    <Scroll refresh={refresh}>
      <LiveNote />
      <ProjectRows />
      <WithoutReview onOpen={open} />
      <TopicList projects={projects.data} topics={topics.data} onOpen={open} />
    </Scroll>
  );
}

function NewestTopic() {
  const { t } = useLanguage();
  const router = useRouter();
  const inFront = useIsFocused();
  const topics = useTopics();
  const topicId = topics.data && newest(topics.data)?.id;
  useWhenReady(inFront ? topicId : undefined, (id) =>
    router.navigate({ pathname: "/topics/[topicId]", params: { topicId: id } }),
  );
  return (
    <Loaded query={topics}>
      {(all) => (
        <View className="flex-1 justify-center px-4">
          {all.length === 0 ? (
            <EmptyState title={t("home.none")} hint={t("home.none.phone")} />
          ) : (
            <EmptyState title={t("phone.topic")} />
          )}
        </View>
      )}
    </Loaded>
  );
}
