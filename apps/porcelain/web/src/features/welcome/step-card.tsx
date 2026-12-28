import type { ReactNode } from "react";

export function StepCard({
  title,
  body,
  children,
}: {
  title: string;
  body: string;
  children: ReactNode;
}) {
  return (
    <section className="animate-arrive">
      <h1 className="text-3xl font-semibold text-balance">{title}</h1>
      <p className="mt-2 text-base text-pretty text-muted-foreground">{body}</p>
      <div className="mt-6 rounded-xl border bg-paper p-4 shadow-key wide:p-5">{children}</div>
    </section>
  );
}
