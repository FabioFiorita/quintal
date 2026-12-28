import type { DesktopBridge, LocalDaemonMode } from "@porcelain/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

const connectionKey = ["desktop", "connection"];
const daemonKey = ["desktop", "daemon"];

export const useDesktopConnection = (desktop: DesktopBridge | undefined) =>
  useQuery({
    queryKey: connectionKey,
    queryFn: () => desktop?.connection() ?? null,
    enabled: desktop !== undefined,
  }).data;

export const useLocalDaemon = (desktop: DesktopBridge) =>
  useQuery({
    queryKey: daemonKey,
    queryFn: () => desktop.localDaemon(),
    refetchInterval: ({ state }) => (state.data?.state === "starting" ? 500 : 5000),
  });

export function useRunLocalDaemon(desktop: DesktopBridge) {
  const queries = useQueryClient();
  return useMutation({
    mutationFn: async (mode: LocalDaemonMode) => {
      const { using } = await desktop.connection();
      await desktop.runLocalDaemon(mode);
      if (using !== (await desktop.connection()).using) window.location.reload();
    },
    onSettled: () => queries.invalidateQueries({ queryKey: daemonKey }),
  });
}
