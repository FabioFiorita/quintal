import type { ListView } from "@tastik/client";
import { createContext, useContext } from "react";

export type AccountSection = "account" | "assistants";

export interface WorkspaceDialogs {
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
