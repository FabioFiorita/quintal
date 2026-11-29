import type { ReactNode } from "react";

export function Heading({
  level,
  id,
  children,
}: {
  level: 1 | 2;
  id?: string;
  children: ReactNode;
}) {
  return level === 1 ? (
    <h1 id={id} className="text-4xl font-semibold tracking-tight sm:text-5xl">
      {children}
    </h1>
  ) : (
    <h2 id={id} className="text-lg font-semibold">
      {children}
    </h2>
  );
}
