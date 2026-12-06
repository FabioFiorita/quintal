import { HeaderHeightContext } from "expo-router/react-navigation";
import { use, type ReactNode } from "react";
import { Platform } from "react-native";
import { KeyboardAvoidingView, KeyboardProvider } from "react-native-keyboard-controller";
import { withUniwind } from "uniwind";
import { keyboardOffset } from "./navigation.ts";
import { currentDevice } from "./stack-options.tsx";

const KeyboardArea = withUniwind(KeyboardAvoidingView);

export function KeyboardTracking({ children }: { children: ReactNode }) {
  return <KeyboardProvider>{children}</KeyboardProvider>;
}

export function KeyboardScreen({
  children,
  scrollAdjustsOnIos = false,
}: {
  children: ReactNode;
  scrollAdjustsOnIos?: boolean;
}) {
  const headerHeight = use(HeaderHeightContext);
  return (
    <KeyboardArea
      behavior="padding"
      enabled={!(scrollAdjustsOnIos && Platform.OS === "ios")}
      keyboardVerticalOffset={keyboardOffset({ device: currentDevice(), headerHeight })}
      className="flex-1 bg-background"
    >
      {children}
    </KeyboardArea>
  );
}

export function KeyboardSheetArea({ children }: { children: ReactNode }) {
  return (
    <KeyboardArea behavior="padding" className="flex-1 justify-end">
      {children}
    </KeyboardArea>
  );
}
