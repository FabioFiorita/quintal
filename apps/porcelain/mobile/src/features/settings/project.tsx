import { useProjectSetup } from "@porcelain/client";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ActionScreen, useLanguage } from "../../ui/index.ts";
import { ProjectChoice } from "../project-choice.tsx";
import { SetupForm } from "../project-setup.tsx";
import { RemoveProject } from "./remove-project.tsx";

export function ProjectScreen() {
  const router = useRouter();
  const { projectId } = useLocalSearchParams<{ projectId: string }>();
  const setup = useProjectSetup(useLanguage().t, projectId);
  return (
    <ActionScreen>
      <ProjectChoice
        projectId={projectId}
        onChoose={(next) => router.setParams({ projectId: next })}
      />
      {setup ? <SetupForm key={`${projectId} ${setup.key}`} setup={setup} /> : null}
      <RemoveProject projectId={projectId} />
    </ActionScreen>
  );
}
