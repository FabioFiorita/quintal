import { useIsFocused } from "expo-router";
import { HeaderHeightContext } from "expo-router/react-navigation";
import { createContext, use, useRef, useState, type ReactNode, type RefObject } from "react";
import { View, type HostInstance, type ScrollViewInstance } from "react-native";
import {
  KeyboardAvoidingView,
  KeyboardAwareScrollView,
  KeyboardController,
  KeyboardControllerNative,
  KeyboardProvider,
  KeyboardStickyView,
  useKeyboardState,
  useWindowDimensions,
  type KeyboardAwareScrollViewRef,
} from "react-native-keyboard-controller";
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { ScopedVariables, withUniwind } from "uniwind";
import type { FormSizes } from "../ui/hooks/use-reveal-problems.ts";
import { useRoomUnderSheet } from "../ui/hooks/use-room-under-sheet.ts";
import { currentDevice } from "./device";
import { KeyboardRoomContext, useKeyboardRooms } from "./keyboard-room.ts";
import { headerOverlap, keyboardOffset } from "./navigation.ts";
import { useInsideSheet } from "./stack-options.tsx";
import { readableWidth, useWindowSize } from "./wide-screen.ts";

const KeyboardArea = withUniwind(KeyboardAvoidingView);
const KeyboardAwareScroll = withUniwind(KeyboardAwareScrollView);
const BelowTheBars = withUniwind(SafeAreaView);
const footerGap = 28;
export const placeInWindow = (view: number) => KeyboardControllerNative.viewPositionInWindow(view);

export function KeyboardTracking({ children }: { children: ReactNode }) {
  return <KeyboardProvider>{children}</KeyboardProvider>;
}

export function KeyboardScreen({ children, footer }: { children: ReactNode; footer?: ReactNode }) {
  const inFront = useIsFocused();
  const headerHeight = use(HeaderHeightContext);
  const [contentHeight, setContentHeight] = useState(0);
  const windowHeight = useWindowDimensions().height;
  const { roomBelow, bottomEdge } = useRoomBelowFooter();
  return (
    <View className="flex-1">
      <KeyboardArea
        behavior="padding"
        enabled={inFront}
        keyboardVerticalOffset={
          footer
            ? windowHeight - contentHeight - roomBelow
            : keyboardOffset({ device: currentDevice(), headerHeight })
        }
        onLayout={(event) => setContentHeight(event.nativeEvent.layout.height)}
        className="flex-1"
      >
        {children}
      </KeyboardArea>
      {footer ? (
        <>
          <KeyboardFooter inFront={inFront} roomBelow={roomBelow}>
            <View
              pointerEvents="none"
              className="absolute inset-x-0 bottom-full h-6 bg-linear-to-t from-background to-background/0"
            />
            <BottomBar edge={false} className="px-4">
              {footer}
            </BottomBar>
          </KeyboardFooter>
          {bottomEdge}
        </>
      ) : null}
    </View>
  );
}

export function closeKeyboard() {
  return KeyboardController.dismiss();
}

export function useKeyboardHeight() {
  return useKeyboardState((state) => state.height);
}

export function useHeaderOverlap() {
  return headerOverlap({ device: currentDevice(), headerHeight: use(HeaderHeightContext) });
}

export function KeyboardSheetArea(props: { centered: boolean; children: ReactNode }) {
  return (
    <SafeAreaProvider>
      <AreaAboveKeyboard {...props} />
    </SafeAreaProvider>
  );
}

function AreaAboveKeyboard({ centered, children }: { centered: boolean; children: ReactNode }) {
  const homeIndicator = useSafeAreaInsets().bottom;
  return (
    <KeyboardArea
      behavior="padding"
      keyboardVerticalOffset={centered ? 0 : -homeIndicator}
      className={`flex-1 ${centered ? "items-center justify-center" : "justify-end"}`}
    >
      {children}
    </KeyboardArea>
  );
}

function useRoomBelowFooter() {
  const [homeIndicator, setHomeIndicator] = useState(0);
  const edge = useRef<HostInstance>(null);
  const insideSheet = useInsideSheet();
  const roomUnderSheet = useRoomUnderSheet(edge, {
    floats: insideSheet && currentDevice().tablet === true,
    windowHeight: useWindowSize().height,
    placeInWindow,
  });
  const keyboardHeight = useKeyboardHeight();
  const room = homeIndicator + roomUnderSheet;
  const bottomEdge = (
    <>
      <HomeIndicatorRoom onHeight={setHomeIndicator} />
      <View ref={edge} collapsable={false} />
    </>
  );
  return { roomBelow: keyboardHeight > 0 ? Math.min(room, keyboardHeight) : room, bottomEdge };
}

function KeyboardFooter({
  inFront,
  roomBelow,
  onHeight,
  children,
}: {
  inFront: boolean;
  roomBelow: number;
  onHeight?: (height: number) => void;
  children: ReactNode;
}) {
  return (
    <KeyboardStickyView
      enabled={inFront}
      offset={{ opened: roomBelow }}
      onLayout={onHeight ? (event) => onHeight(event.nativeEvent.layout.height) : undefined}
    >
      {children}
    </KeyboardStickyView>
  );
}

export function HomeIndicatorRoom({ onHeight }: { onHeight?: (height: number) => void }) {
  return (
    <BelowTheBars
      edges={["bottom"]}
      className="bg-background"
      onLayout={onHeight ? (event) => onHeight(event.nativeEvent.layout.height) : undefined}
    />
  );
}

const ContentUnderFooter = createContext(false);

export function BottomBar({
  children,
  edge,
  className = "px-5",
}: {
  children: ReactNode;
  edge?: boolean;
  className?: string;
}) {
  const contentUnder = use(ContentUnderFooter);
  const border = (edge ?? contentUnder) ? "border-border" : "border-transparent";
  return (
    <View className={`border-t ${border} bg-background pt-3 pb-3 ${className}`}>{children}</View>
  );
}

export function StepRow({
  left,
  overArt = false,
  children,
}: {
  left?: ReactNode;
  overArt?: boolean;
  children?: ReactNode;
}) {
  const backdrop = overArt && left ? "rounded-full bg-background/80" : "";
  return (
    <View pointerEvents="box-none" className="-ml-2 h-11 flex-row items-center gap-3">
      <View className={`size-11 items-center justify-center ${backdrop}`}>{left}</View>
      {children}
    </View>
  );
}

export function StepBar({
  position,
  count,
  label,
}: {
  position: number;
  count: number;
  label: string;
}) {
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ text: label }}
      className="h-1.5 flex-1 flex-row gap-1"
    >
      {Array.from({ length: count }, (_, index) => (
        <View
          key={index}
          className={`flex-1 rounded-full ${index <= position ? "bg-primary" : "bg-primary/20"}`}
        />
      ))}
    </View>
  );
}

export function FloatingHeader({
  fullWidth = false,
  children,
}: {
  fullWidth?: boolean;
  children: ReactNode;
}) {
  return (
    <BelowTheBars
      edges={["top"]}
      pointerEvents="box-none"
      className="absolute inset-x-0 top-0 z-10 px-5 pt-2"
    >
      <View pointerEvents="box-none" className={fullWidth ? "w-full" : readableWidth}>
        {children}
      </View>
    </BelowTheBars>
  );
}

function FixedHeader({ children }: { children?: ReactNode }) {
  return (
    <BelowTheBars edges={["top"]} className="bg-background px-5 pt-2">
      {children}
    </BelowTheBars>
  );
}

function ScrollBody({
  scrollRef,
  sizesRef,
  onContentLaidOut,
  inFront,
  keyboardOpen,
  footerHeight,
  onContentBelow,
  children,
}: {
  scrollRef: RefObject<ScrollViewInstance | null>;
  sizesRef: RefObject<FormSizes>;
  onContentLaidOut: () => boolean;
  inFront: boolean;
  keyboardOpen: boolean;
  footerHeight: number;
  onContentBelow: (below: boolean) => void;
  children: ReactNode;
}) {
  const headerHeight = useHeaderOverlap();
  const scrolled = useRef(0);
  const keyboardAware = useRef<KeyboardAwareScrollViewRef | null>(null);
  const rooms = useKeyboardRooms();
  const followTypedFieldPastGrowingContent = () => {
    if (keyboardOpen) keyboardAware.current?.assureFocusedInputVisible();
  };
  const measure = () => {
    const { content, viewport } = sizesRef.current;
    onContentBelow(content - viewport - scrolled.current > 2);
  };
  return (
    <KeyboardAwareScroll
      ref={(node) => {
        scrollRef.current = node;
        keyboardAware.current = node;
      }}
      className="flex-1"
      contentContainerClassName="px-5 pt-5 pb-6"
      contentInsetAdjustmentBehavior={headerHeight > 0 ? "never" : "automatic"}
      keyboardShouldPersistTaps="handled"
      enabled={inFront}
      bottomOffset={footerHeight + footerGap + rooms.total}
      scrollEventThrottle={16}
      onScroll={({ nativeEvent }) => {
        scrolled.current = nativeEvent.contentOffset.y;
        measure();
      }}
      onLayout={({ nativeEvent }) => {
        sizesRef.current = { ...sizesRef.current, viewport: nativeEvent.layout.height };
        measure();
      }}
      onContentSizeChange={(_width, height) => {
        sizesRef.current = { ...sizesRef.current, content: height };
        measure();
        const revealing = onContentLaidOut();
        if (!revealing) followTypedFieldPastGrowingContent();
      }}
    >
      {headerHeight > 0 ? (
        <ScopedVariables variables={{ "--header-height": headerHeight }}>
          <View className="h-[var(--header-height)]" />
        </ScopedVariables>
      ) : null}
      <KeyboardRoomContext value={rooms.keep}>{children}</KeyboardRoomContext>
    </KeyboardAwareScroll>
  );
}

export function KeyboardFooterScreen({
  scrollRef,
  sizesRef,
  onContentLaidOut,
  scrollKey,
  header,
  children,
  footer,
}: {
  scrollRef: RefObject<ScrollViewInstance | null>;
  sizesRef: RefObject<FormSizes>;
  onContentLaidOut: () => boolean;
  scrollKey?: string | number;
  header?: ReactNode;
  children: ReactNode;
  footer: ReactNode;
}) {
  const inFront = useIsFocused();
  const [footerHeight, setFooterHeight] = useState(0);
  const { roomBelow, bottomEdge } = useRoomBelowFooter();
  const underNativeHeader = (use(HeaderHeightContext) ?? 0) > 0;
  const keyboardOpen = useKeyboardState((state) => state.isVisible);
  const [contentBelow, setContentBelow] = useState(false);
  const [lastScrollKey, setLastScrollKey] = useState(scrollKey);
  if (lastScrollKey !== scrollKey) {
    setLastScrollKey(scrollKey);
    setContentBelow(false);
  }
  return (
    <View className="flex-1 bg-background">
      {header === undefined && underNativeHeader ? null : <FixedHeader>{header}</FixedHeader>}
      <ScrollBody
        key={scrollKey}
        scrollRef={scrollRef}
        sizesRef={sizesRef}
        onContentLaidOut={onContentLaidOut}
        inFront={inFront}
        keyboardOpen={keyboardOpen}
        footerHeight={footerHeight}
        onContentBelow={setContentBelow}
      >
        {children}
      </ScrollBody>
      <KeyboardFooter inFront={inFront} roomBelow={roomBelow} onHeight={setFooterHeight}>
        <ContentUnderFooter value={keyboardOpen || contentBelow}>{footer}</ContentUnderFooter>
      </KeyboardFooter>
      {bottomEdge}
    </View>
  );
}
