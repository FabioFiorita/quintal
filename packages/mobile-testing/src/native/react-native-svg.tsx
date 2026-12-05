import type { ReactNode, SVGProps } from "react";

export default function Svg({
  children,
  ...props
}: SVGProps<SVGSVGElement> & { children?: ReactNode }) {
  return <svg {...props}>{children}</svg>;
}

export function G(props: SVGProps<SVGGElement>) {
  return <g {...props} />;
}

export function Circle(props: SVGProps<SVGCircleElement>) {
  return <circle {...props} />;
}

export function Path(props: SVGProps<SVGPathElement>) {
  return <path {...props} />;
}
