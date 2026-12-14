import type { ReactNode } from "react";

let liquidGlass = false;

export function setLiquidGlassAvailable(available: boolean) {
  liquidGlass = available;
}

export function isLiquidGlassAvailable() {
  return liquidGlass;
}

export function isGlassEffectAPIAvailable() {
  return liquidGlass;
}

export function GlassView({
  children,
  glassEffectStyle = "regular",
  isInteractive = false,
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
  const styleName =
    typeof glassEffectStyle === "string" ? glassEffectStyle : glassEffectStyle.style;
  return (
    <div
      data-testid="glass-view"
      data-glass-style={styleName}
      data-glass-interactive={String(isInteractive)}
      className={className}
    >
      {children}
    </div>
  );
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
