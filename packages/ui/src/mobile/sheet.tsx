import type { ReactNode } from "react";
import {
  Keyboard,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text as NativeText,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { withUniwind } from "uniwind";
import { useAfterClosing } from "../ui/hooks/use-after-closing.ts";
import { useWhenReady } from "../ui/hooks/use-when-ready.ts";
import { Icon } from "./icon.tsx";
import { KeyboardSheetArea } from "./keyboard-screen.tsx";
import { OutsidePinnedAction } from "./pinned-action.tsx";
import { SheetTitle } from "./sheet-title.tsx";
import { Text } from "./text.tsx";

const Panel = withUniwind(SafeAreaView);

export function Sheet({
  open,
  title,
  titleVariant = "heading",
  closeLabel,
  onClose,
  onClosed,
  children,
}: {
  open: boolean;
  title: string;
  titleVariant?: "heading" | "name";
  closeLabel: string;
  onClose: () => void;
  onClosed?: () => void;
  children: ReactNode;
}) {
  const dismissReported = Platform.OS === "ios";
  useWhenReady(open ? "open" : undefined, () => Keyboard.dismiss());
  useAfterClosing(open, () => {
    if (!dismissReported) onClosed?.();
  });
  return (
    <Modal
      visible={open}
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="fade"
      onRequestClose={onClose}
      onDismiss={dismissReported ? onClosed : undefined}
    >
      <KeyboardSheetArea>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={closeLabel}
          onPress={onClose}
          className="absolute inset-0 bg-foreground/30 dark:bg-background/70"
        />
        <Panel
          edges={["bottom"]}
          accessibilityViewIsModal
          className="max-h-[85%] rounded-t-4xl border border-border bg-card px-4 pt-4 pb-3"
        >
          <SheetTitle
            title={title}
            variant={titleVariant}
            closeLabel={closeLabel}
            onClose={onClose}
          />
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentInsetAdjustmentBehavior="automatic"
            contentContainerClassName="gap-1 pb-2"
          >
            <OutsidePinnedAction>{children}</OutsidePinnedAction>
          </ScrollView>
        </Panel>
      </KeyboardSheetArea>
    </Modal>
  );
}

export function SheetHeading({ children }: { children: string }) {
  return (
    <View className="px-2 pt-3 pb-1">
      <Text variant="quiet">{children}</Text>
    </View>
  );
}

export function SheetOption({
  label,
  selected,
  danger = false,
  disabled = false,
  onPress,
}: {
  label: string;
  selected?: boolean;
  danger?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole={selected === undefined ? "button" : "radio"}
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      className={`min-h-12 flex-row items-center justify-between gap-3 rounded-2xl px-3 active:bg-muted ${disabled ? "opacity-40" : ""}`}
    >
      <NativeText
        className={`font-sans text-[17px] ${danger ? "text-destructive" : "text-foreground"} ${selected ? "font-semibold" : ""}`}
      >
        {label}
      </NativeText>
      {selected ? <Icon name="check" size={20} /> : null}
    </Pressable>
  );
}
