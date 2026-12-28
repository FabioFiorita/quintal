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
    <main className="flex min-h-dvh items-center justify-center bg-background p-4">
      <div
        aria-hidden="true"
        className="fixed inset-x-0 top-0 hidden h-8 titlebar-inset:block titlebar-inset:[app-region:drag]"
      />
      <div className="w-full max-w-105 rounded-xl border bg-paper p-6 wide:p-8">
        <Logo className="size-10" />
        <h1 className="mt-5 text-3xl font-semibold">{title}</h1>
        <p className="mt-2 mb-6 text-base text-muted-foreground">{body}</p>
        {children}
      </div>
    </main>
  );
}
