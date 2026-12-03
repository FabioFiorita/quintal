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
    <div className={cn("mx-auto w-full px-4 sm:px-6", wide ? "max-w-page" : "max-w-lead")}>
      {header}
      <main className="grid animate-arrive content-start gap-6 pt-4 pb-12">
        {typeof title === "string" ? (
          <h1 className="font-heading text-3xl font-semibold tracking-tight">{title}</h1>
        ) : (
          title
        )}
        {children}
      </main>
    </div>
  );
}
