import type { ReactNode } from "react";
import { Text as NativeText } from "react-native";

const variants = {
  title: "text-[32px] leading-[38px] font-bold text-text",
  heading: "text-[20px] leading-[26px] font-semibold text-text",
  body: "text-[17px] leading-[24px] text-text",
  quiet: "text-[15px] leading-[21px] text-text-quiet",
  label: "text-[15px] leading-[20px] font-semibold text-text",
  error: "text-[15px] leading-[20px] text-danger",
  amount: "text-[17px] leading-[24px] font-semibold text-text tabular-nums",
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
      className={`font-sans ${variants[variant]} ${center ? "text-center" : ""} ${struck ? "text-text-quiet line-through" : ""}`}
      accessibilityRole={roles[variant]}
      accessibilityLiveRegion={variant === "error" ? "polite" : undefined}
    >
      {children}
    </NativeText>
  );
}
