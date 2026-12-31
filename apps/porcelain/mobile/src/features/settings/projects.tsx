import { projectWords, useProjects } from "@porcelain/client";
import { useRouter } from "expo-router";
import { FormScreen, LinkRow, Rows, useLanguage } from "../../ui/index.ts";
import { Loaded } from "../loaded.tsx";
import { Note } from "./titled.tsx";

export function ProjectsScreen() {
  const { t } = useLanguage();
  const router = useRouter();
  return (
    <FormScreen>
      <Loaded query={useProjects()}>
        {(projects) => (
          <>
            <Note
              text={t(projects.length === 0 ? "settings.projects.empty" : "settings.projects.body")}
            />
            <Rows>
              {projects.map((project) => (
                <LinkRow
                  key={project.id}
                  label={project.name}
                  detail={projectWords(t, project)}
                  onPress={() =>
                    router.navigate({
                      pathname: "/account/project",
                      params: { projectId: project.id },
                    })
                  }
                />
              ))}
            </Rows>
          </>
        )}
      </Loaded>
    </FormScreen>
  );
}
