import { useLocalSearchParams, useRouter } from "expo-router";
import { useWideScreen } from "../../ui/index.ts";

export interface OpenFile {
  readonly area: string;
  readonly part: string;
  readonly path: string;
  readonly comment?: string;
}

interface Lines {
  readonly from: string;
  readonly to: string;
}

const closed = { part: undefined, path: undefined, comment: undefined };

export function useSamplesPlace() {
  const router = useRouter();
  const beside = useWideScreen();
  const { projectId, ...open } = useLocalSearchParams<
    { projectId: string } & Partial<OpenFile & Lines>
  >();
  return {
    projectId,
    ...open,
    beside,
    openProject: (next: string) =>
      router.setParams({ projectId: next, area: undefined, ...closed }),
    openArea: (area: string) => router.setParams({ area, ...closed }),
    openFile: (next: OpenFile) => {
      if (beside) router.setParams({ ...closed, ...next });
      else
        router.navigate({
          pathname: "/projects/[projectId]/file",
          params: { projectId, ...next },
        });
    },
    write: (at: OpenFile & Lines) =>
      router.navigate({
        pathname: "/projects/[projectId]/comment",
        params: { projectId, ...at },
      }),
    back: () => router.back(),
  };
}
