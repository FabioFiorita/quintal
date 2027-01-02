import { useProjectFile } from "@porcelain/client";
import { nameOf } from "@porcelain/contracts";
import { Stack } from "expo-router";
import { View } from "react-native";
import { BelowHeader, HomeIndicatorRoom, useLanguage } from "../../ui/index.ts";
import { FileCode } from "../file-code.tsx";
import { Loaded, NothingHere } from "../loaded.tsx";
import { PathLine } from "../proof/banner.tsx";
import { useCodePlace } from "./place.ts";

export function ProjectFileScreen() {
  const { t } = useLanguage();
  const { path } = useCodePlace();
  return (
    <>
      <Stack.Screen options={{ title: nameOf(path ?? "") }} />
      <BelowHeader>
        {path ? <ProjectFile path={path} /> : <NothingHere title={t("failure.notFound")} />}
      </BelowHeader>
    </>
  );
}

export function ProjectFile({ path }: { path: string }) {
  const { projectId } = useCodePlace();
  return (
    <View className="flex-1">
      <PathLine path={path} />
      <View className="flex-1">
        <Loaded query={useProjectFile(projectId, path)}>
          {({ content }) => <FileCode path={path} code={content} />}
        </Loaded>
      </View>
      <HomeIndicatorRoom />
    </View>
  );
}
