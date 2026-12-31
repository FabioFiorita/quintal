import type { Alert } from "@porcelain/client";

export function AlertWords({ title, text }: Pick<Alert, "title" | "text">) {
  return (
    <span className="text-pretty">
      <span className="mr-1 font-medium text-amber-ink">{title}</span> {text}
    </span>
  );
}

export function AlertOnLine({ alert }: { alert: Alert }) {
  return (
    <div className="flex flex-col gap-1 border-b border-amber/30 bg-amber-soft px-3 py-2.5 last:border-b-0 wide:pr-4 wide:pl-15">
      <p className="max-w-2xl">
        <AlertWords {...alert} />
      </p>
      <p className="max-w-2xl text-pretty text-muted-foreground">{alert.why}</p>
    </div>
  );
}
