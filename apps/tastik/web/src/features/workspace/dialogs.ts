import type { AiChoiceOnDevice } from "@quintal/ai/client";
import type { AccountSection as SharedAccountSection } from "@quintal/auth/web";
import type { ListView } from "@tastik/client";
import { createContext, useContext } from "react";

const ownAccountSections = ["assistants", "subscription"] as const;

export type OwnAccountSection = (typeof ownAccountSections)[number];

export type AccountSection = SharedAccountSection<OwnAccountSection>;

export const accountSections = [
  "profile",
  "security",
  ...ownAccountSections,
] as const satisfies readonly AccountSection[];

interface WorkspaceDialogs {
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
