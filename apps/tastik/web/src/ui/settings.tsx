import { cn } from "cn";
import { useId, type ReactNode, type Ref } from "react";

export function SettingsSection({
  title,
  danger,
  ref,
  children,
}: {
  title: string;
  danger?: boolean;
  ref?: Ref<HTMLElement>;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section ref={ref} aria-labelledby={id} className="grid scroll-mt-4 gap-2">
      <h2
        id={id}
        className={cn(
          "px-1 text-sm font-medium",
          danger ? "text-destructive" : "text-muted-foreground",
        )}
      >
        {title}
      </h2>
      <div
        className={cn(
          "divide-y rounded-lg border",
          danger ? "border-destructive/30 bg-destructive/5" : "bg-card",
        )}
      >
        {children}
      </div>
    </section>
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
