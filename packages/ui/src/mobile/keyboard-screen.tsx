import { HeaderHeightContext } from "expo-router/react-navigation";
import { use, useState, type ReactNode, type RefObject } from "react";
import { Platform, View, type ScrollViewInstance } from "react-native";
import {
  KeyboardAvoidingView,
  KeyboardAwareScrollView,
  KeyboardProvider,
  KeyboardStickyView,
} from "react-native-keyboard-controller";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { withUniwind } from "uniwind";
import { keyboardOffset } from "./navigation.ts";
import { currentDevice } from "./stack-options.tsx";

const KeyboardArea = withUniwind(KeyboardAvoidingView);
const KeyboardAwareScroll = withUniwind(KeyboardAwareScrollView);
const BelowTheBars = withUniwind(SafeAreaView);
const footerGap = 12;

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

export function FixedHeader({ children }: { children: ReactNode }) {
  return (
    <BelowTheBars edges={["top"]} className="bg-background px-5 pt-2">
      {children}
    </BelowTheBars>
  );
}

export function KeyboardFooterScreen({
  scrollRef,
  header,
  children,
  footer,
}: {
  scrollRef: RefObject<ScrollViewInstance | null>;
  header?: ReactNode;
  children: ReactNode;
  footer: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const [footerHeight, setFooterHeight] = useState(0);
  return (
    <View className="flex-1 bg-background">
      {header ? <FixedHeader>{header}</FixedHeader> : null}
      <KeyboardAwareScroll
        ref={(node) => {
          scrollRef.current = node;
        }}
        className="flex-1"
        contentContainerClassName="px-5 pt-5 pb-6"
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        bottomOffset={footerHeight + footerGap}
      >
        {children}
      </KeyboardAwareScroll>
      <KeyboardStickyView
        offset={{ opened: insets.bottom }}
        onLayout={(event) => setFooterHeight(event.nativeEvent.layout.height)}
      >
        <BelowTheBars edges={["bottom"]} className="bg-background px-5 pt-3 pb-3">
          {footer}
        </BelowTheBars>
      </KeyboardStickyView>
    </View>
  );
}
