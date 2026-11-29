import type { Greetings } from "@hello/contracts";
import { Button as PrimitiveButton } from "@ui-sdk/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";
import { Hand, LoaderCircle } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";

const buttonStyles = cva(
  "relative flex min-h-11 justify-center rounded-xl px-4 py-2.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed",
  {
    variants: {
      tone: {
        primary: "bg-primary text-on-primary hover:bg-primary-hover",
        secondary: "border border-input-border bg-surface text-text hover:bg-surface-muted",
      },
    },
    defaultVariants: { tone: "primary" },
  },
);

export function Button({
  busy,
  children,
  className,
  tone,
  disabled,
  ...props
}: Pick<ComponentProps<typeof PrimitiveButton>, "type" | "onClick" | "disabled"> &
  VariantProps<typeof buttonStyles> & { busy?: boolean; className?: string; children: ReactNode }) {
  return (
    <PrimitiveButton
      {...props}
      className={cn(buttonStyles({ tone }), className)}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
    >
      <span className={cn(busy && "invisible")} aria-hidden={busy || undefined}>
        {children}
      </span>
      {busy && <span className="absolute inset-0 grid place-items-center">Adding…</span>}
    </PrimitiveButton>
  );
}

export function TextField({
  label,
  error,
  id,
  ...props
}: ComponentProps<"input"> & { id: string; label: string; error?: string }) {
  const errorId = `${id}-error`;
  return (
    <div className="min-w-0 grow">
      <label htmlFor={id} className="mb-2 block text-sm font-semibold">
        {label}
      </label>
      <input
        {...props}
        id={id}
        className={cn(
          "h-11 w-full rounded-xl border border-input-border bg-surface px-3 text-base text-text placeholder:text-text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
          error && "border-danger",
        )}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
      />
      {error && (
        <p id={errorId} className="mt-2 text-sm text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function GreetingMark() {
  return (
    <span
      aria-hidden="true"
      className="grid size-11 place-items-center rounded-2xl bg-surface-muted text-primary"
    >
      <Hand size={22} strokeWidth={1.8} />
    </span>
  );
}

export function Notice({
  state,
  children,
}: {
  state: "loading" | "empty" | "error";
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex min-h-24 flex-wrap items-center gap-3 rounded-2xl border border-border bg-surface px-4 py-5 text-sm text-text-muted sm:px-5",
        state === "error" && "bg-danger-surface text-danger",
      )}
      role={state === "error" ? "alert" : "status"}
    >
      {state === "loading" && (
        <LoaderCircle aria-hidden="true" size={17} className="motion-safe:animate-spin" />
      )}
      {children}
    </div>
  );
}

export function GreetingList({ greetings }: { greetings: Greetings }) {
  return (
    <ul className="divide-y divide-border rounded-2xl border border-border bg-surface">
      {greetings.map(({ id, message }) => (
        <li key={id} className="px-4 py-4 font-medium wrap-anywhere sm:px-5">
          {message}
        </li>
      ))}
    </ul>
  );
}
