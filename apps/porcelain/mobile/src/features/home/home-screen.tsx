import { refusedWith, useMachine, useProjects, useTopics } from "@porcelain/client";
import { Stack, useIsFocused, useRouter } from "expo-router";
import { useLanguage } from "../../language.ts";
import {
  Button,
  IconPress,
  Quiet,
  Scroll,
  Skeleton,
  useWhenReady,
  useWideScreen,
  View,
} from "../../ui/index.ts";
import { LiveNote } from "../live-note.tsx";
import { Loaded } from "../loaded.tsx";
import { ConnectAgain, ForgetLink } from "../settings/disconnect.tsx";
import { newest } from "./order.ts";
import { TopicList } from "./topic-list.tsx";

export function HomeScreen() {
  const { t } = useLanguage();
  const router = useRouter();
  const wide = useWideScreen();
  return (
    <>
      <Stack.Screen
        options={{
          headerRight: () => (
            <IconPress
              glyph="settings"
              label={t("view.settings")}
              onPress={() => router.navigate("/settings")}
            />
          ),
        }}
      />
      {wide ? <NewestTopic /> : <Topics />}
    </>
  );
}

function Topics() {
  const { t } = useLanguage();
  const router = useRouter();
  const machine = useMachine();
  const projects = useProjects();
  const topics = useTopics();
  const refresh = () => Promise.all([machine.refetch(), projects.refetch(), topics.refetch()]);
  if (refusedWith(machine.error, "not_connected")) return <ConnectAgain />;
  if (projects.data === undefined || topics.data === undefined) {
    if (!machine.isError) return <Skeleton label={t("phone.loading")} />;
    return (
      <Quiet title={t("unreachable.title")} body={t("unreachable.body")}>
        <Button
          label={t("app.retry")}
          loading={machine.isFetching}
          onPress={() => void refresh()}
        />
        <ForgetLink />
      </Quiet>
    );
  }
  return (
    <Scroll refresh={refresh}>
      <LiveNote />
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
    <View fill>
      <Loaded query={topics}>
        {(all) =>
          all.length === 0 ? (
            <Quiet title={t("home.noTopics.title")} body={t("home.noTopics.body")} />
          ) : (
            <Quiet title={t("phone.topic")} />
          )
        }
      </Loaded>
    </View>
  );
}
