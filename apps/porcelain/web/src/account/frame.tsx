import type { ReactNode } from "react";
import { Logo } from "@/ui/logo.tsx";
import { WindowStrip } from "@/ui/window-strip.tsx";

export function Frame({
  title,
  body,
  children,
}: {
  title: string;
  body?: string;
  children?: ReactNode;
}) {
  return (
    <main className="flex h-dvh overflow-y-auto overscroll-contain bg-background px-4 py-8 titlebar-inset:pt-12">
      <WindowStrip />
      <div className="m-auto flex w-full max-w-md flex-col gap-5">
        <Logo className="size-10" />
        <div>
          <h1 className="text-3xl font-semibold text-balance wrap-anywhere">{title}</h1>
          {body ? <p className="mt-2 text-base text-pretty text-muted-foreground">{body}</p> : null}
        </div>
        {children}
      </div>
    </main>
  );
}
