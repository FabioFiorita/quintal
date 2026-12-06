import { HeaderHeightContext } from "expo-router/react-navigation";
import { use, type ReactNode } from "react";
import { KeyboardAvoidingView, Platform } from "react-native";
import { keyboardOffset } from "./navigation.ts";
import { currentDevice } from "./stack-options.tsx";

export function KeyboardScreen({
  children,
  scrollAdjustsOnIos = false,
}: {
  children: ReactNode;
  scrollAdjustsOnIos?: boolean;
}) {
  const headerHeight = use(HeaderHeightContext);
  return (
    <KeyboardAvoidingView
      behavior="padding"
      enabled={!(scrollAdjustsOnIos && Platform.OS === "ios")}
      keyboardVerticalOffset={keyboardOffset({ device: currentDevice(), headerHeight })}
      className="flex-1 bg-background"
    >
      {children}
    </KeyboardAvoidingView>
  );
}

export function KeyboardSheetArea({ children }: { children: ReactNode }) {
  return (
    <KeyboardAvoidingView
      behavior="padding"
      enabled={Platform.OS === "ios"}
      className="flex-1 justify-end"
    >
      {children}
    </KeyboardAvoidingView>
  );
}
