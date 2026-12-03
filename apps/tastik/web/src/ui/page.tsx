import type { ReactNode } from "react";

export function Page({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <main className="mx-auto grid w-full max-w-lead animate-arrive content-start gap-4 px-[max(5vw,16px)] pt-4 pb-12">
      <h1 className="text-[32px] leading-tight font-bold tracking-[-0.02em]">{title}</h1>
      {children}
    </main>
  );
}
