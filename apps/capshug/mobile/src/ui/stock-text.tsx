import type { ReactNode } from "react";
import { Text as NativeText } from "react-native";

export function StockText({ children, low = false }: { children: ReactNode; low?: boolean }) {
  return (
    <NativeText
      textBreakStrategy="balanced"
      lineBreakStrategyIOS="push-out"
      className={`font-sans text-[15px] leading-[21px] ${low ? "font-semibold text-running-low" : "text-muted-foreground"}`}
    >
      {children}
    </NativeText>
  );
}
