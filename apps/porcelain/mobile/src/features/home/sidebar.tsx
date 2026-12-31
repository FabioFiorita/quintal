import {
  failureWords,
  useLiveUpdates,
  useProjects,
  useSession,
  useTopics,
} from "@porcelain/client";
import { useAccountAction } from "@quintal/auth/mobile";
import { useGlobalSearchParams, useRouter } from "expo-router";
import { View } from "react-native";
import { useLanguage } from "../../language.ts";
import { IconButton, NotLoaded, Side, StatusText, Text } from "../../ui/index.ts";
import { ProjectRows } from "./project-rows.tsx";
import { TopicList } from "./topic-list.tsx";

export function Sidebar({ onOpened }: { onOpened: () => void }) {
  const { t } = useLanguage();
  const router = useRouter();
  const { topicId, projectId } = useGlobalSearchParams<{ topicId?: string; projectId?: string }>();
  const projects = useProjects();
  const topics = useTopics();
  const { name, email } = useSession().data?.account ?? {};
  const account = useAccountAction();
  const leave = () => {
    onOpened();
    if (router.canDismiss()) router.dismissAll();
  };
  const lost = useLiveUpdates() === "lost";
  return (
    <Side
      title={t("sidebar.title")}
      foot={
        <View className="flex-row items-center gap-2">
          <View className="flex-1">
            <Text variant="label" lines={1}>
              {name || email || t("app.title")}
            </Text>
            {lost ? <StatusText tone="amber">{t("connection.lost")}</StatusText> : null}
          </View>
          <IconButton
            {...account}
            onPress={() => {
              onOpened();
              account.onPress();
            }}
          />
        </View>
      }
    >
      {projects.data && topics.data ? (
        <>
          <ProjectRows topicId={topicId} projectId={projectId} onLeave={leave} />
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
          problem={(error) => t(failureWords(error).word)}
        />
      )}
    </Side>
  );
}
