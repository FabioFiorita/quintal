import type { DesktopBridge, LocalDaemonMode } from "@porcelain/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

const daemonKey = ["desktop", "daemon"];

export const useLocalDaemon = (desktop: DesktopBridge) =>
  useQuery({
    queryKey: daemonKey,
    queryFn: () => desktop.localDaemon(),
    refetchInterval: ({ state }) => (state.data?.state === "starting" ? 500 : 5000),
  });

export function useRunLocalDaemon(desktop: DesktopBridge) {
  const queries = useQueryClient();
  return useMutation({
    mutationFn: (mode: LocalDaemonMode) => desktop.runLocalDaemon(mode),
    onSettled: () => queries.invalidateQueries({ queryKey: daemonKey }),
  });
}

export const useLinkThisComputer = (desktop: DesktopBridge) =>
  useMutation({ mutationFn: () => desktop.linkComputer() });
