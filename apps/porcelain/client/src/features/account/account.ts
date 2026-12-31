import { changeOptions, inNoLine } from "@quintal/api/client";
import { accountHooks } from "@quintal/auth/client";
import { useQuery } from "@tanstack/react-query";
import { change, prefix, query, usePorcelainClient } from "../../product.ts";
import { keys } from "../../keys.ts";
import { useProjects } from "./machines.ts";

export const account = accountHooks(usePorcelainClient, prefix);

export const {
  sessionQueryOptions,
  useSession,
  useSignIn,
  useSignUp,
  useVerifyTwoFactor,
  useSignOut,
  useSignOutOtherDevices,
  useRequestPasswordReset,
  useResendVerification,
} = account;

const [computersQuery] = query(keys.computers, (client) => client.computers());

export const useComputers = () =>
  useQuery({ ...computersQuery(usePorcelainClient()), refetchInterval: 10_000 });

export function useComputerWith(projectId: string | undefined) {
  const { data: computers } = useComputers();
  const { data: projects } = useProjects();
  const project = projects?.find(({ id }) => id === projectId);
  return project && computers?.find(({ machineId }) => machineId === project.machineId);
}

export const [, useLinkRequest] = query(
  (code: string) => [prefix, "link", code],
  (client, _signal, code) => client.linkRequest(code),
  { staleTime: Infinity },
);

export const useApproveLink = change((client) =>
  changeOptions({
    ...inNoLine,
    mutationFn: (code: string) => client.approveLink(code),
    onSuccess: async (_nothing, _code, _result, { client: queries }) =>
      queries.invalidateQueries({ queryKey: keys.computers }),
  }),
);

export const useRemoveComputer = change((client) =>
  changeOptions({
    ...inNoLine,
    mutationFn: (computerId: string) => client.removeComputer(computerId),
    onSettled: async (_nothing, _error, _id, _result, { client: queries }) =>
      queries.invalidateQueries({ queryKey: keys.computers }),
  }),
);
