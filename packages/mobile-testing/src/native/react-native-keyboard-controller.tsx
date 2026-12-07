import { createContext, use, type ReactNode, type Ref } from "react";
import { ScrollView } from "./react-native.tsx";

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
  bottomOffset = 0,
}: {
  ref?: Ref<HTMLDivElement>;
  children?: ReactNode;
  bottomOffset?: number;
}) {
  return (
    <div data-testid="keyboard-aware-scroll" data-keyboard-bottom-offset={bottomOffset}>
      <ScrollView ref={ref} contentInsetAdjustmentBehavior="automatic">
        {children}
      </ScrollView>
    </div>
  );
}

export function KeyboardStickyView({
  children,
  offset = {},
}: {
  children?: ReactNode;
  offset?: { closed?: number; opened?: number };
}) {
  return (
    <div data-testid="keyboard-sticky" data-keyboard-opened-offset={offset.opened ?? 0}>
      {children}
    </div>
  );
}
