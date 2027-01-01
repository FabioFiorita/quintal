import { useLocalSearchParams, useRouter } from "expo-router";
import { useWideScreen } from "../../ui/index.ts";

type Tab = "files" | "samples";

const nothingOpen = { area: undefined, part: undefined, path: undefined, comment: undefined };

export function useCodePlace() {
  const router = useRouter();
  const beside = useWideScreen();
  const { projectId, tab, path } = useLocalSearchParams<{
    projectId: string;
    tab?: Tab;
    path?: string;
  }>();
  return {
    projectId,
    tab: tab ?? "files",
    path,
    beside,
    openTab: (next: Tab) => router.setParams({ ...nothingOpen, tab: next }),
    openProject: (next: string) => router.setParams({ ...nothingOpen, projectId: next }),
    openFile: (next: string) => {
      if (beside) router.setParams({ path: next });
      else
        router.navigate({
          pathname: "/projects/[projectId]/file",
          params: { projectId, path: next },
        });
    },
  };
}
