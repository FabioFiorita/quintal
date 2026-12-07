import type { ReactNode, SVGProps } from "react";

export default function Svg({
  children,
  ...props
}: SVGProps<SVGSVGElement> & { children?: ReactNode }) {
  return <svg {...props}>{children}</svg>;
}

export function G({ matrix, ...props }: SVGProps<SVGGElement> & { matrix?: number[] }) {
  return <g transform={matrix ? `matrix(${matrix.join(" ")})` : undefined} {...props} />;
}

export function Circle(props: SVGProps<SVGCircleElement>) {
  return <circle {...props} />;
}

export function Line(props: SVGProps<SVGLineElement>) {
  return <line {...props} />;
}

export function Path(props: SVGProps<SVGPathElement>) {
  return <path {...props} />;
}

export function Defs({ children }: { children?: ReactNode }) {
  return <defs>{children}</defs>;
}

export function LinearGradient(props: SVGProps<SVGLinearGradientElement>) {
  return <linearGradient {...props} />;
}

export function RadialGradient(props: SVGProps<SVGRadialGradientElement>) {
  return <radialGradient {...props} />;
}

export function Stop(props: SVGProps<SVGStopElement>) {
  return <stop {...props} />;
}

export function ClipPath(props: SVGProps<SVGClipPathElement>) {
  return <clipPath {...props} />;
}
