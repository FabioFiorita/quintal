import type { ReactNode } from "react";
import { Text as NativeText } from "react-native";
import { useProblemSpot } from "./form-problems.ts";

const variants = {
  title: "font-heading text-[32px] leading-[38px] font-bold text-foreground",
  heading: "font-heading text-[20px] leading-[26px] font-semibold text-foreground",
  name: "font-sans text-[20px] leading-[26px] font-semibold text-foreground",
  body: "font-sans text-[17px] leading-[24px] text-foreground",
  quiet: "font-sans text-[15px] leading-[21px] text-muted-foreground",
  label: "font-sans text-[15px] leading-[20px] font-semibold text-foreground",
  section: "font-sans text-[15px] leading-[20px] font-semibold text-muted-foreground",
  error: "font-sans text-[15px] leading-[20px] text-destructive",
  amount: "font-sans text-[17px] leading-[24px] font-semibold text-foreground tabular-nums",
  action: "font-sans text-[15px] leading-[20px] font-semibold text-primary-foreground",
  code: "font-mono text-[14px] leading-[20px] text-muted-foreground",
  clock:
    "font-heading text-[56px] leading-[64px] font-semibold text-primary-foreground tabular-nums",
} as const;

const roles: Partial<Record<keyof typeof variants, "header" | "alert">> = {
  title: "header",
  heading: "header",
  name: "header",
  section: "header",
  error: "alert",
};

export function Text({
  variant = "body",
  children,
  center = false,
  struck = false,
  dimmed = struck,
  fill = false,
  lines,
  cut = "tail",
  live = false,
  selectable = false,
  largestScale,
}: {
  variant?: keyof typeof variants;
  children: ReactNode;
  center?: boolean;
  struck?: boolean;
  dimmed?: boolean;
  fill?: boolean;
  lines?: number;
  cut?: "head" | "middle" | "tail";
  live?: boolean;
  selectable?: boolean;
  largestScale?: number;
}) {
  const problemSpot = useProblemSpot(variant === "error");
  return (
    <NativeText
      ref={problemSpot}
      key={struck ? "struck" : "plain"}
      numberOfLines={lines}
      ellipsizeMode={cut}
      selectable={selectable}
      maxFontSizeMultiplier={largestScale}
      textBreakStrategy={fill ? "highQuality" : "balanced"}
      lineBreakStrategyIOS={fill ? "standard" : "push-out"}
      className={`${variants[variant]} ${center ? "text-center" : ""} ${dimmed ? "text-muted-foreground" : ""} ${struck ? "line-through" : ""}`}
      accessibilityRole={roles[variant]}
      accessibilityLiveRegion={live || variant === "error" ? "polite" : undefined}
    >
      {children}
    </NativeText>
  );
}
