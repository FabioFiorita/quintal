import { useIsFocused } from "expo-router";
import { HeaderHeightContext } from "expo-router/react-navigation";
import { use, useState, type ReactNode, type RefObject } from "react";
import { View, type ScrollViewInstance } from "react-native";
import {
  KeyboardAvoidingView,
  KeyboardAwareScrollView,
  KeyboardProvider,
  KeyboardStickyView,
} from "react-native-keyboard-controller";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { withUniwind } from "uniwind";
import type { FormSizes } from "../ui/hooks/use-reveal-problems.ts";
import { headerOverlap, keyboardOffset } from "./navigation.ts";
import { currentDevice } from "./stack-options.tsx";

const KeyboardArea = withUniwind(KeyboardAvoidingView);
const KeyboardAwareScroll = withUniwind(KeyboardAwareScrollView);
const BelowTheBars = withUniwind(SafeAreaView);
const footerGap = 12;

export function KeyboardTracking({ children }: { children: ReactNode }) {
  return <KeyboardProvider>{children}</KeyboardProvider>;
}

export function KeyboardScreen({ children, footer }: { children: ReactNode; footer?: ReactNode }) {
  const inFront = useIsFocused();
  const headerHeight = use(HeaderHeightContext);
  const insets = useSafeAreaInsets();
  const [footerHeight, setFooterHeight] = useState(0);
  const footerAboveHomeIndicator = footer ? Math.max(footerHeight - insets.bottom, 0) : 0;
  return (
    <View className="flex-1 bg-background">
      <KeyboardArea
        behavior="padding"
        enabled={inFront}
        keyboardVerticalOffset={
          keyboardOffset({ device: currentDevice(), headerHeight }) + footerAboveHomeIndicator
        }
        className="flex-1"
      >
        {children}
      </KeyboardArea>
      {footer ? (
        <KeyboardFooter
          inFront={inFront}
          onHeight={setFooterHeight}
          className="border-t border-border px-4"
        >
          {footer}
        </KeyboardFooter>
      ) : null}
    </View>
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

function KeyboardFooter({
  inFront,
  onHeight,
  className,
  children,
}: {
  inFront: boolean;
  onHeight: (height: number) => void;
  className: string;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardStickyView
      enabled={inFront}
      offset={{ opened: insets.bottom }}
      onLayout={(event) => onHeight(event.nativeEvent.layout.height)}
    >
      <BelowTheBars edges={["bottom"]} className={`bg-background pt-3 pb-3 ${className}`}>
        {children}
      </BelowTheBars>
    </KeyboardStickyView>
  );
}

function FixedHeader({ children }: { children?: ReactNode }) {
  return (
    <BelowTheBars edges={["top"]} className="bg-background px-5 pt-2">
      {children}
    </BelowTheBars>
  );
}

export function KeyboardFooterScreen({
  scrollRef,
  sizesRef,
  header,
  children,
  footer,
}: {
  scrollRef: RefObject<ScrollViewInstance | null>;
  sizesRef: RefObject<FormSizes>;
  header?: ReactNode;
  children: ReactNode;
  footer: ReactNode;
}) {
  const inFront = useIsFocused();
  const [footerHeight, setFooterHeight] = useState(0);
  return (
    <View className="flex-1 bg-background">
      <FixedHeader>{header}</FixedHeader>
      <KeyboardAwareScroll
        ref={(node) => {
          scrollRef.current = node;
        }}
        className="flex-1"
        contentContainerClassName="px-5 pt-5 pb-6"
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        enabled={inFront}
        bottomOffset={footerHeight + footerGap}
        onLayout={({ nativeEvent }) => {
          sizesRef.current = { ...sizesRef.current, viewport: nativeEvent.layout.height };
        }}
        onContentSizeChange={(_width, height) => {
          sizesRef.current = { ...sizesRef.current, content: height };
        }}
      >
        {children}
      </KeyboardAwareScroll>
      <KeyboardFooter inFront={inFront} onHeight={setFooterHeight} className="px-5">
        {footer}
      </KeyboardFooter>
    </View>
  );
}
