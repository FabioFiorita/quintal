import type { ReactNode } from "react";
import { Text as NativeText } from "react-native";

const variants = {
  title: "text-[32px] leading-[38px] font-bold text-foreground",
  heading: "text-[20px] leading-[26px] font-semibold text-foreground",
  body: "text-[17px] leading-[24px] text-foreground",
  quiet: "text-[15px] leading-[21px] text-muted-foreground",
  label: "text-[15px] leading-[20px] font-semibold text-foreground",
  error: "text-[15px] leading-[20px] text-destructive",
  amount: "text-[17px] leading-[24px] font-semibold text-foreground tabular-nums",
} as const;

const roles: Partial<Record<keyof typeof variants, "header" | "alert">> = {
  title: "header",
  heading: "header",
  error: "alert",
};

export function Text({
  variant = "body",
  children,
  center = false,
  struck = false,
  lines,
  selectable = false,
}: {
  variant?: keyof typeof variants;
  children: ReactNode;
  center?: boolean;
  struck?: boolean;
  lines?: number;
  selectable?: boolean;
}) {
  return (
    <NativeText
      key={struck ? "struck" : "plain"}
      numberOfLines={lines}
      selectable={selectable}
      textBreakStrategy={center ? "balanced" : undefined}
      lineBreakStrategyIOS={center ? "push-out" : undefined}
      className={`font-sans ${variants[variant]} ${center ? "text-center" : ""} ${struck ? "text-muted-foreground line-through" : ""}`}
      accessibilityRole={roles[variant]}
      accessibilityLiveRegion={variant === "error" ? "polite" : undefined}
    >
      {children}
    </NativeText>
  );
}
