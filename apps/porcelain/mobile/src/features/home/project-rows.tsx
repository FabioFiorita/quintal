import { useProjects, useTopics } from "@porcelain/client";
import { usePathname, useRouter } from "expo-router";
import { View } from "react-native";
import { useLanguage } from "../../language.ts";
import { Icon, Row, Rows, Text } from "../../ui/index.ts";
import { newest } from "./order.ts";

const pages = [
  { name: "ask", title: "ask.title", icon: "pullRequest" },
  { name: "samples", title: "samples.title", icon: "file" },
] as const;

export function ProjectRows({
  topicId,
  projectId,
  onLeave,
}: {
  topicId?: string | undefined;
  projectId?: string | undefined;
  onLeave?: () => void;
}) {
  const { t } = useLanguage();
  const router = useRouter();
  const shown = usePathname();
  const projects = useProjects().data ?? [];
  const topics = useTopics().data ?? [];
  const topic = topics.find(({ id }) => id === topicId) ?? newest(topics);
  const project = projectId ?? topic?.projectId ?? projects[0]?.id;
  if (!project) return null;
  return (
    <Rows>
      {pages.map(({ name, title, icon }) => (
        <Row
          key={name}
          label={t(title)}
          selected={projectId !== undefined && shown.endsWith(`/${name}`)}
          onPress={() => {
            onLeave?.();
            router.navigate({
              pathname: `/projects/[projectId]/${name}`,
              params: { projectId: project },
            });
          }}
        >
          <Icon name={icon} size={18} tone="quiet" />
          <View className="flex-1">
            <Text>{t(title)}</Text>
          </View>
          <Icon name="next" size={18} tone="quiet" />
        </Row>
      ))}
    </Rows>
  );
}
