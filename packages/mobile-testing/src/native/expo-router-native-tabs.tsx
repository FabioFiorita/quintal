import type { ReactNode } from "react";

function Trigger({ children }: { name: string; children?: ReactNode }) {
  return <div role="tab">{children}</div>;
}

function Icon() {
  return null;
}

function Label({ children }: { children?: ReactNode }) {
  return <span>{children}</span>;
}

export const NativeTabs = Object.assign(
  ({ children, sidebarAdaptable }: { children?: ReactNode; sidebarAdaptable?: boolean }) => (
    <div role="tablist" aria-orientation={sidebarAdaptable ? "vertical" : "horizontal"}>
      {children}
    </div>
  ),
  { Trigger: Object.assign(Trigger, { Icon, Label }) },
);
