import { cn } from "cn";
import type { ComponentProps } from "react";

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
