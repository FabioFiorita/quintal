import { useProjectFile, useTokens } from "@porcelain/client";
import { nameOf } from "@porcelain/contracts";
import { Stack } from "expo-router";
import { View } from "react-native";
import {
  BelowHeader,
  CodeList,
  fileItems,
  HomeIndicatorRoom,
  useLanguage,
} from "../../ui/index.ts";
import { useCounts } from "../counts.ts";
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
          {({ content }) => <Code path={path} code={content} />}
        </Loaded>
      </View>
      <HomeIndicatorRoom />
    </View>
  );
}

function Code({ path, code }: { path: string; code: string }) {
  const { unmodified } = useCounts();
  return (
    <CodeList
      label={path}
      items={fileItems(code, useTokens(path, code), undefined, [])}
      gapLabel={unmodified}
    />
  );
}
