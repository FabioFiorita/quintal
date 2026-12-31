import type { Translate } from "@porcelain/i18n";
import { useQuery } from "@tanstack/react-query";
import { usePorcelainClient } from "../../product.ts";
import { useComputerWith } from "../account/account.ts";
import { machineQuery, useProjects } from "../account/machines.ts";
import { useChangeProject } from "./change-project.ts";

const usual = "usual";

function useSignedIn(projectId: string) {
  const client = usePorcelainClient();
  const computer = useComputerWith(projectId);
  const asked = { ...machineQuery(client, computer?.id ?? ""), enabled: computer?.online === true };
  return useQuery(asked).data?.claudeAccounts;
}

export function useClaudeAccount(t: Translate, projectId: string) {
  const { data: projects } = useProjects();
  const signedIn = useSignedIn(projectId);
  const { mutate, isPending, variables, error } = useChangeProject(projectId);
  const chosen = projects?.find(({ id }) => id === projectId)?.claudeAccount;
  const isListed = signedIn?.some(({ id }) => id === chosen?.id);
  const accounts = [...(signedIn ?? []), ...(chosen && !isListed ? [chosen] : [])];
  if (accounts.length === 0) return undefined;
  const value = (isPending ? variables.claudeAccountId : chosen?.id) ?? usual;
  const isSignedOut = chosen && value === chosen.id && isListed === false;
  return {
    body: isSignedOut
      ? t("claude.account.signedOut", { email: chosen.email })
      : t(value === usual ? "claude.account.usual.body" : "claude.account.only"),
    error,
    choice: {
      label: t("claude.account"),
      value,
      onChange: (next: string) => mutate({ claudeAccountId: next === usual ? null : next }),
      options: [
        { value: usual, label: t("claude.account.usual") },
        ...accounts.map(({ id, email }) => ({ value: id, label: email })),
      ],
    },
  };
}
