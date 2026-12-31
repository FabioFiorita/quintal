import { useAccountAction } from "@quintal/auth/mobile";
import { Stack } from "expo-router";
import { createContext, use, type ReactNode } from "react";
import {
  Beside,
  HeaderActions,
  useLanguage,
  useRoomyScreen,
  useSide,
  useWideScreen,
} from "../../ui/index.ts";
import { useNewList } from "./new-list.ts";
import { ListsSidebar } from "./sidebar.tsx";

const SidebarStays = createContext(false);

export function useSidebarStays() {
  return use(SidebarStays);
}

export function ListsBeside({
  openListId,
  children,
}: {
  openListId: string | undefined;
  children: ReactNode;
}) {
  const { t } = useLanguage();
  const wide = useWideScreen();
  const { toggle, ...side } = useSide(useRoomyScreen());
  const newList = useNewList();
  const account = useAccountAction();
  return (
    <>
      <Stack.Screen
        options={{
          gestureEnabled: openListId !== undefined && !wide,
        }}
      />
      {wide ? (
        <HeaderActions
          side="left"
          actions={[
            { icon: "sidebar", label: t("lists.sidebar"), onPress: toggle },
            account,
            { icon: "plus", label: t("lists.new"), onPress: newList },
          ]}
        />
      ) : null}
      <Beside
        {...side}
        side={wide ? <ListsSidebar openListId={openListId} onOpened={side.putAway} /> : null}
        closeLabel={t("app.close")}
      >
        <SidebarStays value={side.stays && side.open}>{children}</SidebarStays>
      </Beside>
    </>
  );
}
