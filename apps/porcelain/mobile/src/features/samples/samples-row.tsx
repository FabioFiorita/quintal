import { useProjects, useTopics } from "@porcelain/client";
import { View } from "react-native";
import { useLanguage } from "../../language.ts";
import { Icon, Row, Rows, Text } from "../../ui/index.ts";
import { newest } from "../home/order.ts";

export function SamplesRow({
  topicId,
  projectId,
  onOpen,
}: {
  topicId?: string | undefined;
  projectId?: string | undefined;
  onOpen: (projectId: string) => void;
}) {
  const { t } = useLanguage();
  const projects = useProjects().data ?? [];
  const topics = useTopics().data ?? [];
  const topic = topics.find(({ id }) => id === topicId) ?? newest(topics);
  const project = projectId ?? topic?.projectId ?? projects[0]?.id;
  if (!project) return null;
  return (
    <Rows>
      <Row
        label={t("samples.title")}
        selected={projectId !== undefined}
        onPress={() => onOpen(project)}
      >
        <Icon name="file" size={18} tone="quiet" />
        <View className="flex-1">
          <Text>{t("samples.title")}</Text>
        </View>
        <Icon name="next" size={18} tone="quiet" />
      </Row>
    </Rows>
  );
}
