import type { ThisComputerBridge, LocalDaemonMode } from "@porcelain/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

const daemonKey = ["desktop", "daemon"];

export const useLocalDaemon = (computer: ThisComputerBridge) =>
  useQuery({
    queryKey: daemonKey,
    queryFn: () => computer.localDaemon(),
    refetchInterval: ({ state }) => (state.data?.state === "starting" ? 500 : 5000),
  });

export function useRunLocalDaemon(computer: ThisComputerBridge) {
  const queries = useQueryClient();
  return useMutation({
    mutationFn: (mode: LocalDaemonMode) => computer.runLocalDaemon(mode),
    onSettled: () => queries.invalidateQueries({ queryKey: daemonKey }),
  });
}

export const useLinkThisComputer = (computer: ThisComputerBridge) =>
  useMutation({ mutationFn: () => computer.linkComputer() });
