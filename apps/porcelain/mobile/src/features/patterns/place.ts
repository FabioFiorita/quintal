import { usePatterns } from "@porcelain/client";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useWideScreen } from "../../ui/index.ts";

export interface OpenFiles {
  readonly path: string;
  readonly besidePath: string | undefined;
}

type Written = {
  projectId: string;
  area?: string;
  pattern?: string;
  way?: string;
} & Partial<OpenFiles>;

const numberIn = (text: string | undefined) => (text === undefined ? undefined : Number(text));

export function usePatternsPlace() {
  const router = useRouter();
  const beside = useWideScreen();
  const { projectId, area = "", pattern, way, ...files } = useLocalSearchParams<Written>();
  const go = (screen: "patterns" | "pattern" | "thread", params: Omit<Written, "projectId">) =>
    router.navigate({
      pathname: `/projects/[projectId]/${screen}`,
      params: { projectId, ...params },
    });
  return {
    projectId,
    area,
    pattern: numberIn(pattern),
    way: numberIn(way),
    ...files,
    beside,
    openArea: (next: string) => go("patterns", { area: next }),
    openPattern: (next: number) => {
      if (beside) router.setParams({ pattern: String(next), way: undefined });
      else go("pattern", { area, pattern: String(next) });
    },
    openWay: (next: number) => router.setParams({ way: String(next) }),
    writeThread: (at: { pattern: number; way: number } & OpenFiles) =>
      go("thread", { ...at, area, pattern: String(at.pattern), way: String(at.way) }),
    back: () => router.back(),
  };
}

export function usePatternHere() {
  const { projectId, area, pattern: chosen = 0 } = usePatternsPlace();
  const query = usePatterns(projectId);
  const reading = query.data?.readings.find((one) => one.area === area);
  const pattern = reading?.patterns[chosen];
  return { query, shown: reading && pattern ? { reading, pattern, index: chosen } : undefined };
}
