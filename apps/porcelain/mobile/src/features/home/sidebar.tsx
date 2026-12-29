import { useLiveUpdates, useMachine, useProjects, useTopics } from "@porcelain/client";
import { useGlobalSearchParams, useRouter } from "expo-router";
import { useLanguage } from "../../language.ts";
import { queries } from "../../machine.ts";
import { IconPress, Side, Skeleton, View, Words } from "../../ui/index.ts";
import { TopicList } from "./topic-list.tsx";

export function Sidebar({ onOpened }: { onOpened: () => void }) {
  const { t } = useLanguage();
  const router = useRouter();
  const { topicId } = useGlobalSearchParams<{ topicId?: string }>();
  const { data: projects } = useProjects();
  const { data: topics } = useTopics();
  const { data: machine } = useMachine();
  const lost = useLiveUpdates(queries) === "lost";
  return (
    <Side
      title={t("sidebar.title")}
      foot={
        <View layout="row" gap="small">
          <View fill>
            <Words size="small" face="strong" lines={1}>
              {machine?.name ?? "Porcelain"}
            </Words>
            <Words size="tiny" tone={lost ? "amber" : "quiet"}>
              {t(lost ? "connection.lost" : "machine.reads")}
            </Words>
          </View>
          <IconPress
            glyph="settings"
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
        <Skeleton label={t("phone.loading")} />
      )}
    </Side>
  );
}
