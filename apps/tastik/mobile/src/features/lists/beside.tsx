import { Stack } from "expo-router";
import { createContext, use, useState, type ReactNode } from "react";
import { Pressable, View } from "react-native";
import {
  IconButton,
  useLanguage,
  useRoomyScreen,
  SideDrawer,
  useWideScreen,
} from "../../ui/index.ts";
import { AccountButton } from "../account/button.tsx";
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
  const roomy = useRoomyScreen();
  const [hidden, setHidden] = useState(false);
  const [drawn, setDrawn] = useState(false);
  const stays = roomy && !hidden;
  const newList = useNewList();
  const sidebar = <ListsSidebar openListId={openListId} onOpened={() => setDrawn(false)} />;
  return (
    <>
      <Stack.Screen
        options={{
          gestureEnabled: openListId !== undefined && !wide,
          headerLeft: wide
            ? () => (
                <View className="flex-row items-center gap-1">
                  <IconButton
                    icon="sidebar"
                    label={t("lists.sidebar")}
                    onPress={() => (roomy ? setHidden(!hidden) : setDrawn(!drawn))}
                  />
                  <AccountButton />
                  <IconButton icon="plus" label={t("lists.new")} onPress={newList} />
                </View>
              )
            : undefined,
        }}
      />
      <View className={`flex-1 flex-row-reverse ${wide ? "bg-background" : ""}`}>
        <SidebarStays value={stays}>
          <View className="flex-1">{children}</View>
        </SidebarStays>
        {stays ? <View className="w-80 border-r border-border bg-muted/40">{sidebar}</View> : null}
        {wide && !roomy ? (
          <SideDrawer
            open={drawn}
            backdrop={
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("app.close")}
                onPress={() => setDrawn(false)}
                className="flex-1 bg-foreground/30 dark:bg-background/70"
              />
            }
          >
            <View className="flex-1 border-r border-border bg-background">{sidebar}</View>
          </SideDrawer>
        ) : null}
      </View>
    </>
  );
}
