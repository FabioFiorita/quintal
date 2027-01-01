import { createContext, use, useState, type ReactNode } from "react";
import { AccountDialog } from "./account.tsx";
import type { AccountSection } from "./sections.ts";

const Open = createContext<(section: AccountSection, projectId?: string) => void>(() => undefined);
const Asked = createContext<string | undefined>(undefined);

export const useOpenAccount = () => use(Open);
export const useAskedProject = () => use(Asked);

export function AccountWindow({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [section, setSection] = useState<AccountSection>("profile");
  const [projectId, setProjectId] = useState<string>();
  const show = (next: AccountSection, project?: string) => {
    setSection(next);
    setProjectId(project);
    setOpen(true);
  };
  return (
    <Open value={show}>
      {children}
      <Asked value={projectId}>
        <AccountDialog
          open={open}
          onOpenChange={setOpen}
          section={section}
          onSectionChange={setSection}
        />
      </Asked>
    </Open>
  );
}
