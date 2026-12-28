import type { ReactNode } from "react";
import { Logo } from "@/ui/logo.tsx";

export function Lonely({
  title,
  body,
  children,
}: {
  title: string;
  body: string;
  children?: ReactNode;
}) {
  return (
    <main className="flex h-dvh overflow-y-auto overscroll-contain bg-background p-4 titlebar-inset:pt-12">
      <div
        aria-hidden="true"
        className="fixed inset-x-0 top-0 hidden h-8 titlebar-inset:block titlebar-inset:[app-region:drag]"
      />
      <div className="m-auto w-full max-w-128 rounded-xl border bg-paper p-6 shadow-pane wide:p-8">
        <Logo className="size-10" />
        <h1 className="mt-5 text-3xl font-semibold">{title}</h1>
        <p className="mt-2 mb-6 text-base text-muted-foreground">{body}</p>
        {children}
      </div>
    </main>
  );
}
