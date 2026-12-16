import type { AiChoiceOnDevice } from "@quintal/ai/client";
import type { ListView } from "@tastik/client";
import { createContext, useContext } from "react";

export const accountSections = ["profile", "security", "assistants", "subscription"] as const;

export type AccountSection = (typeof accountSections)[number];

export interface WorkspaceDialogs {
  readonly aiChoice: AiChoiceOnDevice;
  readonly openSearch: () => void;
  readonly openNewList: () => void;
  readonly openAccount: (section: AccountSection) => void;
  readonly listView: ListView;
  readonly setListView: (view: ListView) => void;
}

export const WorkspaceDialogsContext = createContext<WorkspaceDialogs | null>(null);

export function useWorkspace() {
  const workspace = useContext(WorkspaceDialogsContext);
  if (workspace === null) throw new Error("useWorkspace runs inside the signed-in workspace.");
  return workspace;
}
