import { useMachine, useProjects, useTopics } from "@porcelain/client";
import { useGlobalSearchParams, useRouter } from "expo-router";
import { View } from "react-native";
import { useLanguage } from "../../language.ts";
import { IconButton, NotLoaded, Side, StatusText, Text } from "../../ui/index.ts";
import { useLive } from "../live.ts";
import { SamplesRow } from "../samples/samples-row.tsx";
import { TopicList } from "./topic-list.tsx";

export function Sidebar({ onOpened }: { onOpened: () => void }) {
  const { t } = useLanguage();
  const router = useRouter();
  const { topicId, projectId } = useGlobalSearchParams<{ topicId?: string; projectId?: string }>();
  const projects = useProjects();
  const topics = useTopics();
  const { data: machine } = useMachine();
  const leave = () => {
    onOpened();
    if (router.canDismiss()) router.dismissAll();
  };
  const lost = useLive() === "lost";
  return (
    <Side
      title={t("sidebar.title")}
      foot={
        <View className="flex-row items-center gap-2">
          <View className="flex-1">
            <Text variant="label" lines={1}>
              {machine?.name ?? "Porcelain"}
            </Text>
            {lost ? (
              <StatusText tone="amber">{t("connection.lost")}</StatusText>
            ) : (
              <Text variant="quiet">{t("machine.reads")}</Text>
            )}
          </View>
          <IconButton
            icon="settings"
            label={t("view.settings")}
            onPress={() => {
              onOpened();
              router.navigate("/settings");
            }}
          />
        </View>
      }
    >
      {projects.data && topics.data ? (
        <>
          <SamplesRow
            topicId={topicId}
            projectId={projectId}
            onOpen={(id) => {
              leave();
              router.navigate({
                pathname: "/projects/[projectId]/samples",
                params: { projectId: id },
              });
            }}
          />
          <TopicList
            projects={projects.data}
            topics={topics.data}
            open={topicId}
            onOpen={(id) => {
              leave();
              router.navigate({ pathname: "/topics/[topicId]", params: { topicId: id } });
            }}
          />
        </>
      ) : (
        <NotLoaded
          loads={[projects, topics]}
          label={t("phone.loading")}
          notSaved={t("unreachable.title")}
          problem={() => t("unreachable.title")}
        />
      )}
    </Side>
  );
}
