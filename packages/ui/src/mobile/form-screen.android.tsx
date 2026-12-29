import { FormScroll } from "./form-scroll.tsx";
import type { FormScreenProps } from "./form-screen.types.ts";
import { KeyboardScreen } from "./keyboard-screen.tsx";

export function FormScreen({ children }: FormScreenProps) {
  return (
    <KeyboardScreen>
      <FormScroll>{children}</FormScroll>
    </KeyboardScreen>
  );
}
