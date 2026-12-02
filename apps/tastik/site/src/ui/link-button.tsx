import { cn } from "cn";
import type { ReactNode } from "react";

export function LinkButton({
  href,
  wide,
  children,
}: {
  href: string;
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <a
      href={href}
      className={cn(
        "inline-flex min-h-13.5 items-center justify-center rounded-[14px] bg-accent px-6.5 text-[17px] font-semibold text-on-accent no-underline hover:brightness-105 focus-visible:outline-text",
        wide && "mt-1 w-full",
      )}
    >
      {children}
    </a>
  );
}
