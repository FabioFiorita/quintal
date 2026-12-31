import { cn } from "cn";
import { useId, type ReactNode } from "react";

export function SettingsSection({
  title,
  note,
  danger,
  children,
}: {
  title: string;
  note?: string;
  danger?: boolean;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="grid gap-2">
      <h2
        id={id}
        className={cn(
          "px-1 text-sm font-medium",
          danger ? "text-destructive" : "text-muted-foreground",
        )}
      >
        {title}
      </h2>
      {note === undefined ? null : (
        <p className="-mt-1 px-1 text-sm text-pretty text-muted-foreground">{note}</p>
      )}
      <SettingsGroup danger={danger}>{children}</SettingsGroup>
    </section>
  );
}

export function SettingsGroup({ danger, children }: { danger?: boolean; children: ReactNode }) {
  return (
    <div
      className={cn(
        "divide-y rounded-lg border",
        danger ? "border-destructive/30 bg-destructive/5" : "bg-card",
      )}
    >
      {children}
    </div>
  );
}

export function SettingsRow({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex items-start gap-3 px-4 py-3.5">
      {icon === undefined ? null : (
        <span className="hidden size-8 shrink-0 items-center justify-center rounded-sm bg-muted text-muted-foreground sm:flex [&_svg]:size-4">
          {icon}
        </span>
      )}
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3">
        <div className="grid min-w-0 flex-1 basis-44 gap-0.5">
          <div className="font-medium break-words">{title}</div>
          {description === undefined ? null : (
            <div className="text-sm text-muted-foreground">{description}</div>
          )}
        </div>
        {action === undefined ? null : <div className="flex shrink-0 gap-2">{action}</div>}
      </div>
    </div>
  );
}

export function SettingsBlock({ children }: { children: ReactNode }) {
  return <div className="grid justify-items-start gap-4 px-4 py-4">{children}</div>;
}
