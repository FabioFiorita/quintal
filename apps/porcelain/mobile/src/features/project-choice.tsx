import { useProjects } from "@porcelain/client";
import { View } from "react-native";
import { useLanguage } from "../language.ts";
import { Menu, Pill, Text } from "../ui/index.ts";

export function ProjectChoice({
  projectId,
  onChoose,
}: {
  projectId: string;
  onChoose: (projectId: string) => void;
}) {
  const { t } = useLanguage();
  const projects = useProjects().data ?? [];
  const name = projects.find(({ id }) => id === projectId)?.name ?? "";
  if (projects.length < 2) return <Text variant="quiet">{name}</Text>;
  const label = `${t("samples.project")}: ${name}`;
  return (
    <Menu
      label={label}
      title={t("samples.project")}
      sections={[
        {
          key: "projects",
          options: projects.map((project) => ({
            label: project.name,
            selected: project.id === projectId,
            onPress: () => onChoose(project.id),
          })),
        },
      ]}
    >
      {(open) => (
        <View className="self-start">
          <Pill icon="down" label={name} accessibilityLabel={label} onPress={open} />
        </View>
      )}
    </Menu>
  );
}
