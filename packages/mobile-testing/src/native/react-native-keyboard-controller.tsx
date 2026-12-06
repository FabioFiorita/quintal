import { createContext, use, type ReactNode } from "react";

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
