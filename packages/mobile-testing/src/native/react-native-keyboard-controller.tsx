import { useState, type ReactNode, type Ref } from "react";
import { ScrollView } from "./react-native.tsx";

type ScrollViewProps = Parameters<typeof ScrollView>[0];

let keyboardVisible = false;

export function setKeyboardVisible(visible: boolean) {
  keyboardVisible = visible;
}

export function KeyboardProvider({ children }: { children?: ReactNode }) {
  return children;
}

export function KeyboardAvoidingView({
  children,
  enabled = true,
  keyboardVerticalOffset = 0,
}: {
  children?: ReactNode;
  behavior?: "height" | "position" | "padding" | "translate-with-padding";
  enabled?: boolean;
  keyboardVerticalOffset?: number;
}) {
  return (
    <div
      data-testid="keyboard-avoiding"
      data-keyboard-avoiding={String(enabled)}
      data-keyboard-offset={keyboardVerticalOffset}
    >
      {children}
    </div>
  );
}

export function KeyboardAwareScrollView({
  ref,
  children,
  enabled = true,
  bottomOffset = 0,
  onLayout,
  onContentSizeChange,
  onScroll,
}: {
  ref?: Ref<HTMLDivElement>;
  children?: ReactNode;
  enabled?: boolean;
  bottomOffset?: number;
  onLayout?: ScrollViewProps["onLayout"];
  onContentSizeChange?: ScrollViewProps["onContentSizeChange"];
  onScroll?: ScrollViewProps["onScroll"];
  scrollEventThrottle?: number;
}) {
  const [assured, setAssured] = useState(0);
  const withAssure = (node: HTMLDivElement | null) => {
    if (node !== null) {
      Object.assign(node, { assureFocusedInputVisible: () => setAssured((times) => times + 1) });
    }
    if (typeof ref === "function") return ref(node);
    if (ref) ref.current = node;
  };
  return (
    <div
      data-testid="keyboard-aware-scroll"
      data-keyboard-aware={String(enabled)}
      data-keyboard-bottom-offset={bottomOffset}
      data-focused-input-assured={assured}
    >
      <ScrollView
        ref={withAssure}
        contentInsetAdjustmentBehavior="automatic"
        onLayout={onLayout}
        onContentSizeChange={onContentSizeChange}
        onScroll={onScroll}
      >
        {children}
      </ScrollView>
    </div>
  );
}

export function KeyboardStickyView({
  children,
  enabled = true,
  offset = {},
}: {
  children?: ReactNode;
  enabled?: boolean;
  offset?: { closed?: number; opened?: number };
}) {
  return (
    <div
      data-testid="keyboard-sticky"
      data-keyboard-sticky={String(enabled)}
      data-keyboard-opened-offset={offset.opened ?? 0}
    >
      {children}
    </div>
  );
}

let sheetBottom = 0;

export function setSheetBottom(bottom: number) {
  sheetBottom = bottom;
}

export const KeyboardControllerNative = {
  viewPositionInWindow: async (_tag: number) => ({ x: 0, y: sheetBottom, width: 0, height: 0 }),
};

export const KeyboardController = {
  dismiss: async () => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  },
};

export function useKeyboardState<T>(select: (state: { isVisible: boolean; height: number }) => T) {
  return select({ isVisible: keyboardVisible, height: keyboardVisible ? 336 : 0 });
}
