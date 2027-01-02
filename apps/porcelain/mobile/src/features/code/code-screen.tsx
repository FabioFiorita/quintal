import { View } from "react-native";
import { BelowHeader, Choice, useLanguage } from "../../ui/index.ts";
import { SidebarButton } from "../home/with-sidebar.tsx";
import { Patterns } from "../patterns/patterns.tsx";
import { ProjectChoice } from "../project-choice.tsx";
import { Files } from "./files.tsx";
import { useCodePlace } from "./place.ts";

export function CodeScreen() {
  const { t } = useLanguage();
  const { projectId, tab, openTab, openProject } = useCodePlace();
  return (
    <>
      <SidebarButton />
      <BelowHeader>
        <View className="w-full max-w-md gap-3 px-4 pt-3">
          <ProjectChoice projectId={projectId} onChoose={openProject} />
          <Choice
            fill
            label={t("code.title")}
            value={tab}
            options={[
              { value: "files", label: t("code.files") },
              { value: "patterns", label: t("code.patterns") },
            ]}
            onChange={openTab}
          />
        </View>
        <View className="flex-1">
          {tab === "patterns" ? <Patterns /> : <Files key={projectId} />}
        </View>
      </BelowHeader>
    </>
  );
}
