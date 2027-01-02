import type { FindPatterns, StartThread } from "@porcelain/contracts";
import { inNoLine } from "@quintal/api/client";
import { keys } from "../../keys.ts";
import { change, query } from "../../product.ts";
import { refresh } from "../../refresh.ts";

export const [, usePatterns] = query(
  keys.patterns,
  (client, _signal, projectId) => client.patterns(projectId),
  { staleTime: 0 },
);

export const [, usePatternFile] = query(
  (projectId: string, area: string, readAt: string, path: string) =>
    [...keys.patternFiles(projectId), area, readAt, path] as const,
  (client, _signal, projectId, area, _readAt, path) => client.patternFile(projectId, area, path),
);

export const useFindPatterns = change((client, projectId: string) => ({
  ...inNoLine,
  mutationFn: (asked: FindPatterns) => client.findPatterns(projectId, asked),
  onSettled: refresh(keys.patterns(projectId)),
}));

export const [, useThreadStarter] = query(
  keys.threadStarter,
  (client, _signal, projectId) => client.threadStarter(projectId),
  { staleTime: 0 },
);

export const useStartThread = change((client, projectId: string) => ({
  ...inNoLine,
  mutationFn: (thread: StartThread) => client.startThread(projectId, thread),
  onSettled: refresh(keys.threadStarter(projectId)),
}));
