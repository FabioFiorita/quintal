import { useMachine, useProjects, useTopics } from "@porcelain/client";
import { useGlobalSearchParams, useRouter } from "expo-router";
import { View } from "react-native";
import { useLanguage } from "../../language.ts";
import { IconButton, Loading, Side, StatusText, Text } from "../../ui/index.ts";
import { useLive } from "../live.ts";
import { TopicList } from "./topic-list.tsx";

export function Sidebar({ onOpened }: { onOpened: () => void }) {
  const { t } = useLanguage();
  const router = useRouter();
  const { topicId } = useGlobalSearchParams<{ topicId?: string }>();
  const { data: projects } = useProjects();
  const { data: topics } = useTopics();
  const { data: machine } = useMachine();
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
      {projects && topics ? (
        <TopicList
          compact
          projects={projects}
          topics={topics}
          open={topicId}
          onOpen={(id) => {
            onOpened();
            if (router.canDismiss()) router.dismissAll();
            router.navigate({ pathname: "/topics/[topicId]", params: { topicId: id } });
          }}
        />
      ) : (
        <Loading label={t("phone.loading")} />
      )}
    </Side>
  );
}
