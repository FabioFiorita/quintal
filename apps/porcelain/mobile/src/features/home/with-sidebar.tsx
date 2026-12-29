import { useState, type ReactNode } from "react";
import { useLanguage } from "../../language.ts";
import { Beside, IconButton, useSideFits, useWideScreen } from "../../ui/index.ts";
import { Sidebar } from "./sidebar.tsx";

export function WithSidebar({
  shown,
  children,
}: {
  shown: boolean;
  children: (button: (() => ReactNode) | undefined) => ReactNode;
}) {
  const { t } = useLanguage();
  const wide = useWideScreen();
  const fits = useSideFits();
  const [hidden, setHidden] = useState(false);
  const [drawn, setDrawn] = useState(false);
  const open = fits ? !hidden : drawn;
  return (
    <Beside
      side={shown && wide ? <Sidebar onOpened={() => setDrawn(false)} /> : null}
      open={open}
      closeLabel={t("sidebar.hide")}
      onClose={() => setDrawn(false)}
    >
      {children(
        wide
          ? () => (
              <IconButton
                icon="sidebar"
                label={t(open ? "sidebar.hide" : "sidebar.open")}
                onPress={() => (fits ? setHidden(open) : setDrawn(!open))}
              />
            )
          : undefined,
      )}
    </Beside>
  );
}
