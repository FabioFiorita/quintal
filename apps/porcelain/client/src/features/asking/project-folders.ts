import { checkers, type Project } from "@porcelain/contracts";
import type { Translate } from "@porcelain/i18n";
import { useState } from "react";
import { useProjects } from "../account/machines.ts";
import { useChangeProject } from "./change-project.ts";

const examples = { claude: "~/.claude-work", codex: "~/.codex-work" } as const;

export const projectWords = (t: Translate, { claudeFolder, codexFolder, asksSince }: Project) =>
  [
    [claudeFolder, codexFolder].filter(Boolean).join(", ") || t("project.folders.usual"),
    t(asksSince === null ? "ask.when.onlyMe" : "ask.when.byItself"),
  ].join(" · ");

export function useProjectFolders(t: Translate, projectId: string) {
  const { data: projects } = useProjects();
  const { mutate, isPending, error } = useChangeProject(projectId);
  const [switched, setSwitched] = useState<boolean>();
  const project = projects?.find(({ id }) => id === projectId);
  if (!project) return undefined;
  const saved = { claude: project.claudeFolder ?? "", codex: project.codexFolder ?? "" };
  type Folders = typeof saved;
  const hasAny = (folders: Folders) => checkers.some((agent) => folders[agent].trim() !== "");
  const isOwn = switched ?? hasAny(saved);
  return {
    label: t("project.folders"),
    body: t(isOwn ? "project.folders.own.body" : "project.folders.usual.body"),
    isOwn,
    turn: (on: boolean) => {
      setSwitched(on);
      if (on || !hasAny(saved)) return;
      const nothing = { claudeFolder: null, codexFolder: null };
      mutate(nothing, { onError: () => setSwitched(undefined) });
    },
    fields: checkers.map((agent) => ({
      agent,
      label: t(`project.folders.${agent}`),
      placeholder: examples[agent],
    })),
    saved,
    savedKey: Object.values(saved).join(" "),
    canSave: (folders: Folders) =>
      hasAny(folders) && checkers.some((agent) => folders[agent].trim() !== saved[agent]),
    save: ({ claude, codex }: Folders) =>
      mutate({ claudeFolder: claude.trim() || null, codexFolder: codex.trim() || null }),
    isSaving: isPending,
    error,
  };
}

export type ProjectFolderChoice = NonNullable<ReturnType<typeof useProjectFolders>>;
