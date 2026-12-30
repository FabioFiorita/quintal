import { useState } from "react";
import { Keyboard, ScrollView, View } from "react-native";
import { FormSheet } from "react-native-screens/experimental";
import { SafeAreaView } from "react-native-safe-area-context";
import { ScopedVariables, withUniwind } from "uniwind";
import { useWhenReady } from "../ui/hooks/use-when-ready.ts";
import { OutsidePinnedAction } from "./pinned-action.tsx";
import { SheetTitle } from "./sheet-title.tsx";
import type { SheetProps } from "./sheet.types.ts";
import { useThemeColors } from "./theme-colors.ts";
import { useWindowSize } from "./wide-screen.ts";

const Page = withUniwind(SafeAreaView);
const tallest = 0.8;

export function Sheet({ open, title, locked = false, onClose, children }: SheetProps) {
  const [card] = useThemeColors(["--color-card"]);
  const { height } = useWindowSize();
  const [opened, setOpened] = useState(false);
  useWhenReady(open ? "open" : undefined, () => {
    Keyboard.dismiss();
    setOpened(true);
  });
  return (
    <FormSheet
      isOpen={open}
      detents="fitToContents"
      prefersGrabberVisible
      preventNativeDismiss={locked}
      onNativeDismiss={onClose}
      nativeContainerStyle={{ backgroundColor: card }}
    >
      <ScopedVariables variables={{ "--sheet-max": height * tallest }}>
        <Page edges={["bottom"]} className="max-h-[var(--sheet-max)] bg-card px-4 pt-6 pb-3">
          <SheetTitle title={title} onClose={locked ? () => undefined : onClose} />
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentInsetAdjustmentBehavior="automatic"
            contentContainerClassName="gap-1 pb-2"
          >
            <View>
              <OutsidePinnedAction>{opened ? children : null}</OutsidePinnedAction>
            </View>
          </ScrollView>
        </Page>
      </ScopedVariables>
    </FormSheet>
  );
}
