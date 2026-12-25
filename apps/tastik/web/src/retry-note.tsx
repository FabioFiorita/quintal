import { Alert, AlertAction, AlertDescription } from "@quintal/ui/shadcn/alert";
import { Button } from "@quintal/ui/web";
import { useLanguage } from "./language.tsx";

export function RetryNote({
  message,
  onRetry,
  variant,
  className,
}: {
  message: string;
  onRetry: () => void;
  variant?: "default" | "destructive";
  className?: string;
}) {
  const { t } = useLanguage();
  return (
    <Alert variant={variant ?? "destructive"} className={className}>
      <AlertDescription>{message}</AlertDescription>
      <AlertAction>
        <Button size="sm" type="button" onClick={onRetry}>
          {t("app.retry")}
        </Button>
      </AlertAction>
    </Alert>
  );
}
