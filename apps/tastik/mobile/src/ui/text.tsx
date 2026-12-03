import type { ReactNode } from "react";
import { Text as NativeText } from "react-native";

const variants = {
  title: "text-[32px] leading-[38px] font-bold text-text",
  heading: "text-[20px] leading-[26px] font-semibold text-text",
  body: "text-[17px] leading-[24px] text-text",
  quiet: "text-[15px] leading-[21px] text-text-quiet",
} as const;

export function Text({
  variant = "body",
  children,
  center = false,
}: {
  variant?: keyof typeof variants;
  children: ReactNode;
  center?: boolean;
}) {
  return (
    <NativeText
      className={`font-sans ${variants[variant]} ${center ? "text-center" : ""}`}
      accessibilityRole={variant === "title" || variant === "heading" ? "header" : undefined}
    >
      {children}
    </NativeText>
  );
}
