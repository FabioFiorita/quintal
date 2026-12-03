import { cn } from "cn";
import type { ReactNode } from "react";

export function Page({
  header,
  title,
  wide,
  children,
}: {
  header: ReactNode;
  title: ReactNode;
  wide?: boolean;
  children?: ReactNode;
}) {
  return (
    <div className={cn("mx-auto w-full px-[max(5vw,16px)]", wide ? "max-w-page" : "max-w-lead")}>
      {header}
      <main className="grid animate-arrive content-start gap-4 pt-4 pb-12">
        {typeof title === "string" ? (
          <h1 className="text-[32px] leading-tight font-bold tracking-[-0.02em]">{title}</h1>
        ) : (
          title
        )}
        {children}
      </main>
    </div>
  );
}
