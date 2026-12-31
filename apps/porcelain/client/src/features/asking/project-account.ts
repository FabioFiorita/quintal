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
  const { data } = useQuery(asked);
  if (!data) return undefined;
  const { claudeAccounts = [], codexAccounts = [] } = data;
  return [
    ...claudeAccounts.map((account) => ({ ...account, agent: "Claude" })),
    ...codexAccounts.map((account) => ({ ...account, agent: "Codex" })),
  ];
}

function useChosen(projectId: string) {
  const { data: projects } = useProjects();
  const project = projects?.find(({ id }) => id === projectId);
  if (project?.claudeAccount) return { ...project.claudeAccount, agent: "Claude" };
  return project?.codexAccount ? { ...project.codexAccount, agent: "Codex" } : undefined;
}

export function useProjectAccount(t: Translate, projectId: string) {
  const signedIn = useSignedIn(projectId);
  const chosen = useChosen(projectId);
  const { mutate, isPending, variables, error } = useChangeProject(projectId);
  const isListed = signedIn?.some(({ id }) => id === chosen?.id);
  const accounts = [...(signedIn ?? []), ...(chosen && !isListed ? [chosen] : [])];
  if (accounts.length === 0) return undefined;
  const choosing = isPending ? (variables.claudeAccountId ?? variables.codexAccountId) : chosen?.id;
  const value = choosing ?? usual;
  const isSignedOut = chosen && value === chosen.id && isListed === false;
  const choose = (next: string) => {
    const agent = accounts.find(({ id }) => id === next)?.agent;
    mutate({
      claudeAccountId: agent === "Claude" ? next : null,
      codexAccountId: agent === "Codex" ? next : null,
    });
  };
  return {
    body: isSignedOut
      ? t("project.account.signedOut", { email: chosen.email })
      : t(value === usual ? "project.account.usual.body" : "project.account.only"),
    error,
    choice: {
      label: t("project.account"),
      value,
      onChange: choose,
      options: [
        { value: usual, label: t("project.account.usual") },
        ...accounts.map(({ id, email, agent }) => ({ value: id, label: `${agent}: ${email}` })),
      ],
    },
  };
}
