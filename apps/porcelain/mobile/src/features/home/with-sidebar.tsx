import { useAccountAction } from "@quintal/auth/mobile";
import { createContext, use, type ReactNode } from "react";
import {
  Beside,
  HeaderActions,
  useLanguage,
  useRoomyScreen,
  useSide,
  useWideScreen,
} from "../../ui/index.ts";
import { Sidebar } from "./sidebar.tsx";

const threeColumns = 1100;
const SidebarToggle = createContext({ open: false, toggle: () => {} });

export function WithSidebar({ shown, children }: { shown: boolean; children: ReactNode }) {
  const { t } = useLanguage();
  const wide = useWideScreen();
  const { toggle, ...side } = useSide(useRoomyScreen(threeColumns));
  return (
    <Beside
      {...side}
      side={shown && wide ? <Sidebar onOpened={side.putAway} /> : null}
      closeLabel={t("sidebar.hide")}
    >
      <SidebarToggle value={{ open: side.open, toggle }}>{children}</SidebarToggle>
    </Beside>
  );
}

export function SidebarButton() {
  const { t } = useLanguage();
  const wide = useWideScreen();
  const { open, toggle } = use(SidebarToggle);
  const account = useAccountAction();
  if (!wide) return null;
  return (
    <HeaderActions
      side="left"
      actions={[
        { icon: "sidebar", label: t(open ? "sidebar.hide" : "sidebar.open"), onPress: toggle },
        account,
      ]}
    />
  );
}
