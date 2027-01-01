import { View } from "react-native";
import { BelowHeader, Choice, useLanguage } from "../../ui/index.ts";
import { SidebarButton } from "../home/with-sidebar.tsx";
import { ProjectChoice } from "../project-choice.tsx";
import { Samples } from "../samples/samples.tsx";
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
              { value: "samples", label: t("code.samples") },
            ]}
            onChange={openTab}
          />
        </View>
        <View className="flex-1">
          {tab === "samples" ? <Samples /> : <Files key={projectId} />}
        </View>
      </BelowHeader>
    </>
  );
}
