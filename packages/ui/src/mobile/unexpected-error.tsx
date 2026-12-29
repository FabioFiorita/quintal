import { useWhenReady } from "../ui/hooks/use-when-ready.ts";
import { ErrorState } from "./error-state.tsx";
import { useScreenLanguage } from "./language.ts";

export function UnexpectedErrorScreen({
  error,
  retry,
  reporting,
  errorDetail,
}: {
  error: Error;
  retry: () => Promise<void>;
  reporting?: { report: (error: Error, context: { where: "screen"; fatal: false }) => void };
  errorDetail?: (error: Error) => string;
}) {
  const { t } = useScreenLanguage();
  useWhenReady(error, (value) => reporting?.report(value, { where: "screen", fatal: false }));
  return (
    <ErrorState
      title={t("app.unexpectedError")}
      detail={errorDetail?.(error)}
      onRetry={() => void retry()}
    />
  );
}
