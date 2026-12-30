import { createContext, use, useState, type ReactNode } from "react";
import { useLanguage } from "../../language.ts";
import { Beside, HeaderActions, useSideFits, useWideScreen } from "../../ui/index.ts";
import { Sidebar } from "./sidebar.tsx";

const SidebarToggle = createContext({ open: false, toggle: () => {} });

export function WithSidebar({ shown, children }: { shown: boolean; children: ReactNode }) {
  const { t } = useLanguage();
  const wide = useWideScreen();
  const fits = useSideFits();
  const [hidden, setHidden] = useState(false);
  const [drawn, setDrawn] = useState(false);
  const open = fits ? !hidden : drawn;
  const toggle = () => (fits ? setHidden(open) : setDrawn(!open));
  return (
    <Beside
      side={shown && wide ? <Sidebar onOpened={() => setDrawn(false)} /> : null}
      open={open}
      closeLabel={t("sidebar.hide")}
      onClose={() => setDrawn(false)}
    >
      <SidebarToggle value={{ open, toggle }}>{children}</SidebarToggle>
    </Beside>
  );
}

export function SidebarButton() {
  const { t } = useLanguage();
  const wide = useWideScreen();
  const { open, toggle } = use(SidebarToggle);
  if (!wide) return null;
  return (
    <HeaderActions
      side="left"
      actions={[
        { icon: "sidebar", label: t(open ? "sidebar.hide" : "sidebar.open"), onPress: toggle },
      ]}
    />
  );
}
