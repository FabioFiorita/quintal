import { cn } from "cn";
import type { ReactNode } from "react";

export function Page({
  header,
  footer,
  title,
  wide,
  stage,
  children,
}: {
  header: ReactNode;
  footer: ReactNode;
  title: ReactNode;
  wide?: boolean;
  stage?: boolean;
  children?: ReactNode;
}) {
  return (
    <div
      className={cn(
        "mx-auto flex min-h-dvh w-full flex-col px-4 titlebar-inset:pt-8 sm:px-6",
        wide ? "max-w-page" : "max-w-lead",
      )}
    >
      <div
        aria-hidden
        className="fixed inset-x-0 top-0 hidden h-8 titlebar-inset:block titlebar-inset:[app-region:drag]"
      />
      {header}
      <main
        className={cn(
          "grid flex-1 animate-arrive gap-6 pt-4 pb-12",
          stage ? "content-start sm:content-center sm:pt-8" : "content-start",
        )}
      >
        {typeof title === "string" ? (
          <h1 className="font-heading text-3xl font-semibold tracking-tight">{title}</h1>
        ) : (
          title
        )}
        {children}
      </main>
      {footer}
    </div>
  );
}
