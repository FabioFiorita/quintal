import { createContext, use, useState, type ReactNode } from "react";
import { AccountDialog } from "./account.tsx";
import type { AccountSection } from "./sections.ts";

const Open = createContext<(section: AccountSection) => void>(() => undefined);

export const useOpenAccount = () => use(Open);

export function AccountWindow({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [section, setSection] = useState<AccountSection>("profile");
  const show = (next: AccountSection) => {
    setSection(next);
    setOpen(true);
  };
  return (
    <Open value={show}>
      {children}
      <AccountDialog
        open={open}
        onOpenChange={setOpen}
        section={section}
        onSectionChange={setSection}
      />
    </Open>
  );
}
