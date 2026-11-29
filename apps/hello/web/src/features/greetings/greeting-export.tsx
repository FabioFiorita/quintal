import type { Greeting } from "@hello/contracts";
import { useHelloTranslation } from "@hello/i18n";
import { useMutation } from "@tanstack/react-query";
import { useAnalytics } from "../../integrations/analytics/index.tsx";
import type { Platform } from "../../integrations/platform/index.tsx";
import { Button, Notice } from "../../ui/index.ts";

export function GreetingExport({
  exportGreetings,
  greetings,
}: {
  exportGreetings: NonNullable<Platform["exportGreetings"]>;
  greetings: readonly Greeting[] | undefined;
}) {
  const t = useHelloTranslation();
  const analytics = useAnalytics();
  const job = useMutation({
    mutationFn: exportGreetings,
    onSuccess: (result, exported) => {
      if (result.status === "saved") {
        analytics.event("greetings_exported", { screen: "greetings", count: exported.length });
      }
    },
  });

  return (
    <div className="space-y-2">
      <Button
        type="button"
        tone="secondary"
        className="min-w-32"
        disabled={!greetings}
        busy={job.isPending}
        busyLabel={t("greetings.exporting")}
        onClick={() => {
          if (greetings) job.mutate(greetings);
        }}
      >
        {t("greetings.export")}
      </Button>
      {job.data?.status === "saved" && (
        <p className="text-text-muted wrap-anywhere" role="status">
          {t("greetings.exportSaved", { location: job.data.location })}
        </p>
      )}
      {job.isError && (
        <Notice inline state="error">
          {t("greetings.exportFailed")}
        </Notice>
      )}
    </div>
  );
}
