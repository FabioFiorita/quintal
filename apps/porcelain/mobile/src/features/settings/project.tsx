import {
  failureWords,
  useProjectFolders,
  useWhenToAsk,
  type ProjectFolderChoice,
} from "@porcelain/client";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import {
  ActionScreen,
  Card,
  Choice,
  MainAction,
  SwitchRow,
  TextField,
  useLanguage,
} from "../../ui/index.ts";
import { Failure } from "../loaded.tsx";
import { ProjectChoice } from "../project-choice.tsx";
import { Note, Titled } from "./titled.tsx";

export function ProjectScreen() {
  const router = useRouter();
  const { projectId } = useLocalSearchParams<{ projectId: string }>();
  return (
    <ActionScreen>
      <ProjectChoice
        projectId={projectId}
        onChoose={(next) => router.setParams({ projectId: next })}
      />
      <WhenToAsk projectId={projectId} />
      <Folders key={projectId} projectId={projectId} />
    </ActionScreen>
  );
}

function Folders({ projectId }: { projectId: string }) {
  const { t } = useLanguage();
  const folders = useProjectFolders(t, projectId);
  if (!folders) return null;
  return (
    <>
      <View className="gap-2">
        <Card>
          <SwitchRow label={folders.label} value={folders.isOwn} onChange={folders.turn} />
        </Card>
        <Note text={folders.body} />
      </View>
      {folders.isOwn ? <FoldersForm key={folders.savedKey} folders={folders} /> : null}
    </>
  );
}

function FoldersForm({ folders }: { folders: ProjectFolderChoice }) {
  const { t } = useLanguage();
  const [typed, setTyped] = useState(folders.saved);
  const { word, detail = "" } = failureWords(folders.error);
  return (
    <>
      {folders.fields.map(({ agent, ...words }) => (
        <TextField
          key={agent}
          keyboard="url"
          value={typed[agent]}
          onChange={(folder) => setTyped({ ...typed, [agent]: folder })}
          {...words}
        />
      ))}
      <MainAction
        label={t("project.folders.save")}
        problem={folders.error ? `${t(word)} ${detail}`.trim() : undefined}
        disabled={!folders.canSave(typed)}
        loading={folders.isSaving}
        onPress={() => folders.save(typed)}
      />
    </>
  );
}

function WhenToAsk({ projectId }: { projectId: string }) {
  const { t } = useLanguage();
  const when = useWhenToAsk(t, projectId);
  if (!when) return null;
  const { choice, body, error } = when;
  return (
    <>
      <Titled title={choice.label} note={body}>
        <Choice {...choice} />
      </Titled>
      {error ? <Failure error={error} /> : null}
    </>
  );
}
