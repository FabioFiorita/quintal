import { HeaderHeightContext } from "expo-router/react-navigation";
import { use, type ReactNode } from "react";
import { KeyboardAvoidingView, KeyboardProvider } from "react-native-keyboard-controller";
import { withUniwind } from "uniwind";
import { headerOverlap, keyboardOffset } from "./navigation.ts";
import { currentDevice } from "./stack-options.tsx";

const KeyboardArea = withUniwind(KeyboardAvoidingView);

export function KeyboardTracking({ children }: { children: ReactNode }) {
  return <KeyboardProvider>{children}</KeyboardProvider>;
}

export function KeyboardScreen({ children }: { children: ReactNode }) {
  const headerHeight = use(HeaderHeightContext);
  return (
    <KeyboardArea
      behavior="padding"
      keyboardVerticalOffset={keyboardOffset({ device: currentDevice(), headerHeight })}
      className="flex-1 bg-background"
    >
      {children}
    </KeyboardArea>
  );
}

export function useHeaderOverlap() {
  return headerOverlap({ device: currentDevice(), headerHeight: use(HeaderHeightContext) });
}

export function KeyboardSheetArea({ children }: { children: ReactNode }) {
  return (
    <KeyboardArea behavior="padding" className="flex-1 justify-end">
      {children}
    </KeyboardArea>
  );
}
