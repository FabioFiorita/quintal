import type { ReactNode } from "react";

export function isLiquidGlassAvailable() {
  return false;
}

export function isGlassEffectAPIAvailable() {
  return false;
}

export function GlassView({
  children,
  className,
}: {
  glassEffectStyle?: string | { style: string };
  isInteractive?: boolean;
  tintColor?: string;
  colorScheme?: string;
  style?: unknown;
  className?: string;
  children?: ReactNode;
}) {
  return <div className={className}>{children}</div>;
}

export function GlassContainer({
  children,
  className,
}: {
  style?: unknown;
  className?: string;
  children?: ReactNode;
}) {
  return <div className={className}>{children}</div>;
}
