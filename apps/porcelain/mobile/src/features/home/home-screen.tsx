import { refusedWith, useMachine, useProjects, useTopics } from "@porcelain/client";
import { useIsFocused, useRouter } from "expo-router";
import { View } from "react-native";
import { useConnection } from "../../kept.ts";
import { useLanguage } from "../../language.ts";
import {
  EmptyState,
  HeaderActions,
  NotLoaded,
  Scroll,
  useWhenReady,
  useWideScreen,
} from "../../ui/index.ts";
import { LiveNote } from "../live-note.tsx";
import { Loaded } from "../loaded.tsx";
import { ConnectAgain, ForgetLink } from "../settings/disconnect.tsx";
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
            icon: "settings",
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
  const connection = useConnection();
  const away = connection != null && "computerId" in connection;
  const machine = useMachine();
  const projects = useProjects();
  const topics = useTopics();
  const refresh = () => Promise.all([machine.refetch(), projects.refetch(), topics.refetch()]);
  if (refusedWith(machine.error, "not_connected")) return <ConnectAgain />;
  if (projects.data === undefined || topics.data === undefined) {
    return (
      <NotLoaded
        loads={[machine, projects, topics]}
        label={t("phone.loading")}
        notSaved={t("unreachable.title")}
        problem={() => t("unreachable.title")}
        detail={() => t(away ? "away.failed" : "unreachable.body")}
      >
        {away ? null : <ForgetLink />}
      </NotLoaded>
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
