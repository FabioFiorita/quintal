import { createContext, use, type ReactNode, type Ref } from "react";
import { ScrollView } from "./react-native.tsx";

type ScrollViewProps = Parameters<typeof ScrollView>[0];

const Tracking = createContext(false);

export function KeyboardProvider({ children }: { children?: ReactNode }) {
  return <Tracking value>{children}</Tracking>;
}

export function KeyboardAvoidingView({
  children,
  behavior,
  enabled = true,
  keyboardVerticalOffset = 0,
}: {
  children?: ReactNode;
  behavior?: "height" | "position" | "padding" | "translate-with-padding";
  enabled?: boolean;
  keyboardVerticalOffset?: number;
}) {
  const tracked = use(Tracking);
  return (
    <div
      data-testid="keyboard-avoiding"
      data-keyboard-behavior={behavior}
      data-keyboard-avoiding={String(enabled)}
      data-keyboard-offset={keyboardVerticalOffset}
      data-keyboard-tracked={String(tracked)}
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
}: {
  ref?: Ref<HTMLDivElement>;
  children?: ReactNode;
  enabled?: boolean;
  bottomOffset?: number;
  onLayout?: ScrollViewProps["onLayout"];
  onContentSizeChange?: ScrollViewProps["onContentSizeChange"];
}) {
  return (
    <div
      data-testid="keyboard-aware-scroll"
      data-keyboard-aware={String(enabled)}
      data-keyboard-bottom-offset={bottomOffset}
    >
      <ScrollView
        ref={ref}
        contentInsetAdjustmentBehavior="automatic"
        onLayout={onLayout}
        onContentSizeChange={onContentSizeChange}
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
