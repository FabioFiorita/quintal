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

export function Text({
  variant = "body",
  children,
  center = false,
  struck = false,
  lines,
}: {
  variant?: keyof typeof variants;
  children: ReactNode;
  center?: boolean;
  struck?: boolean;
  lines?: number;
}) {
  return (
    <NativeText
      numberOfLines={lines}
      className={`font-sans ${variants[variant]} ${center ? "text-center" : ""} ${struck ? "text-text-quiet line-through" : ""}`}
      accessibilityRole={variant === "title" || variant === "heading" ? "header" : undefined}
    >
      {children}
    </NativeText>
  );
}
