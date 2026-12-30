import { failureWords, useComputers, useProjects, useTopics } from "@porcelain/client";
import { useIsFocused, useRouter } from "expo-router";
import { View } from "react-native";
import { useLanguage } from "../../language.ts";
import {
  EmptyState,
  HeaderActions,
  NotLoaded,
  Scroll,
  useWhenReady,
  useWideScreen,
} from "../../ui/index.ts";
import { LinkFirst } from "../account/link-first.tsx";
import { LiveNote } from "../live-note.tsx";
import { Loaded } from "../loaded.tsx";
import { SamplesRow } from "../samples/samples-row.tsx";
import { newest } from "./order.ts";
import { TopicList } from "./topic-list.tsx";

export function HomeScreen() {
  const { t } = useLanguage();
  const router = useRouter();
  const wide = useWideScreen();
  return (
    <>
      <HeaderActions
        actions={[
          {
            icon: "account",
            label: t("view.settings"),
            onPress: () => router.navigate("/settings"),
          },
        ]}
      />
      {wide ? <NewestTopic /> : <Topics />}
    </>
  );
}

function Topics() {
  const { t } = useLanguage();
  const router = useRouter();
  const computers = useComputers();
  const projects = useProjects();
  const topics = useTopics();
  const refresh = () => Promise.all([computers.refetch(), projects.refetch(), topics.refetch()]);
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
      <SamplesRow
        onOpen={(projectId) =>
          router.navigate({ pathname: "/projects/[projectId]/samples", params: { projectId } })
        }
      />
      <TopicList
        projects={projects.data}
        topics={topics.data}
        onOpen={(topicId) =>
          router.navigate({ pathname: "/topics/[topicId]", params: { topicId } })
        }
      />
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
