import { useState, type ReactNode } from "react";
import { Keyboard, Modal, Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ScopedVariables, withUniwind } from "uniwind";
import { useWhenReady } from "../ui/hooks/use-when-ready.ts";
import { KeyboardSheetArea } from "./keyboard-screen.tsx";
import { useScreenLanguage } from "./language.ts";
import { lastTouch } from "./last-touch.ts";
import { menuPlace, type MenuPlace } from "./menu-place.ts";
import { OutsidePinnedAction } from "./pinned-action.tsx";
import { SheetTitle } from "./sheet-title.tsx";
import type { SheetProps } from "./sheet.types.ts";
import { useWideScreen, useWindowSize } from "./wide-screen.ts";

const Panel = withUniwind(SafeAreaView);

export function DrawnSheet({
  open,
  title,
  titleVariant = "heading",
  menu = false,
  onClose,
  children,
}: SheetProps & { titleVariant?: "heading" | "name"; menu?: boolean }) {
  const { t } = useScreenLanguage();
  useWhenReady(open ? "open" : undefined, () => Keyboard.dismiss());
  const wide = useWideScreen();
  const backdrop = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t("app.close")}
      onPress={onClose}
      className={`absolute inset-0 ${wide && menu ? "" : "bg-foreground/30 dark:bg-background/70"}`}
    />
  );
  const content = (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerClassName="gap-1 pb-2"
    >
      <OutsidePinnedAction>{children}</OutsidePinnedAction>
    </ScrollView>
  );
  const heading = <SheetTitle title={title} variant={titleVariant} onClose={onClose} />;
  return (
    <Modal
      visible={open}
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="fade"
      onRequestClose={onClose}
    >
      {wide && menu ? (
        <>
          {backdrop}
          <Menu>{content}</Menu>
        </>
      ) : (
        <KeyboardSheetArea centered={wide}>
          {backdrop}
          {wide ? (
            <View
              accessibilityViewIsModal
              className="max-h-[85%] w-full max-w-md rounded-3xl border border-border bg-card px-4 pt-4 pb-3"
            >
              {heading}
              {content}
            </View>
          ) : (
            <Panel
              edges={["bottom"]}
              accessibilityViewIsModal
              className="max-h-[85%] rounded-t-4xl border border-border bg-card px-4 pt-4 pb-3"
            >
              {heading}
              {content}
            </Panel>
          )}
        </KeyboardSheetArea>
      )}
    </Modal>
  );
}

function menuVariables({ side, level, maxHeight }: MenuPlace) {
  return {
    "--menu-side": "left" in side ? side.left : side.right,
    "--menu-level": "top" in level ? level.top : level.bottom,
    "--menu-max": maxHeight,
  };
}

function Menu({ children }: { children: ReactNode }) {
  const window = useWindowSize();
  const [touch] = useState(lastTouch);
  const place = menuPlace(touch ?? { x: window.width / 2, y: window.height / 3 }, window);
  const side = "left" in place.side ? "left-[var(--menu-side)]" : "right-[var(--menu-side)]";
  const level = "top" in place.level ? "top-[var(--menu-level)]" : "bottom-[var(--menu-level)]";
  return (
    <ScopedVariables variables={menuVariables(place)}>
      <View
        accessibilityViewIsModal
        className={`absolute w-[300px] rounded-3xl border border-border bg-card p-2 shadow-xl max-h-[var(--menu-max)] ${side} ${level}`}
      >
        {children}
      </View>
    </ScopedVariables>
  );
}
