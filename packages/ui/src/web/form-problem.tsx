import { cn } from "cn";

export function FormProblem({
  message,
  className,
}: {
  message: string | undefined;
  className?: string;
}) {
  if (message === undefined) return null;
  return (
    <p role="alert" className={cn("text-sm text-destructive", className)}>
      {message}
    </p>
  );
}
