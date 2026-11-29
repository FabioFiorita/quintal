import { useCreateGreeting, useGreetings } from "@hello/client";
import { createGreetingSchema, invalidGreetingNameCode } from "@hello/contracts";
import { useHelloTranslation } from "@hello/i18n";
import { useForm } from "@tanstack/react-form";
import { useAnalytics } from "../../integrations/analytics/index.tsx";
import { usePlatform } from "../../integrations/platform/index.tsx";
import { Button, Heading, Notice, Surface, TextField } from "../../ui/index.ts";
import { GreetingExport } from "./greeting-export.tsx";
import { GreetingList } from "./greeting-list.tsx";
import { GreetingMark } from "./greeting-mark.tsx";

export function GreetingsScreen() {
  const t = useHelloTranslation();
  const greetings = useGreetings();
  const { exportGreetings } = usePlatform();
  const analytics = useAnalytics();
  const creation = useCreateGreeting();
  const form = useForm({
    defaultValues: { name: "" },
    validators: { onSubmit: createGreetingSchema },
    onSubmit: ({ value, formApi }) => {
      creation.mutate(value, {
        onSuccess: () => {
          analytics.event("greeting_created", { screen: "greetings" });
          formApi.reset();
        },
      });
    },
  });

  return (
    <main className="mx-auto max-w-2xl px-4 pt-10 pb-12 sm:px-8 sm:pt-16">
      <header className="mb-7 space-y-3">
        <GreetingMark />
        <Heading level={1}>{t("greetings.title")}</Heading>
      </header>
      <Surface>
        <form
          className="space-y-3 p-4 sm:p-5"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            if (!form.state.isSubmitting && !creation.isPending) void form.handleSubmit();
          }}
        >
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
            <form.Field name="name">
              {(field) => (
                <TextField
                  id="greeting-name"
                  name={field.name}
                  label={t("greetings.name")}
                  value={field.state.value}
                  error={
                    field.state.meta.errors[0]?.message === invalidGreetingNameCode
                      ? t("greetings.invalidName")
                      : undefined
                  }
                  onChange={(event) => field.handleChange(event.target.value)}
                />
              )}
            </form.Field>
            <Button
              type="submit"
              busy={creation.isPending}
              busyLabel={t("greetings.adding")}
              className="w-full sm:mt-7 sm:w-auto"
            >
              {t("greetings.add")}
            </Button>
          </div>
          {creation.isError && (
            <Notice state="error" inline>
              {t("greetings.addFailure")}
            </Notice>
          )}
        </form>
      </Surface>
      <section aria-labelledby="recent-greetings" className="mt-8 space-y-3">
        <Heading level={2} id="recent-greetings">
          {t("greetings.recent")}
        </Heading>
        {exportGreetings && (
          <GreetingExport exportGreetings={exportGreetings} greetings={greetings.data} />
        )}
        {greetings.isPending || (greetings.isFetching && greetings.isError) ? (
          <Notice state="loading">{t("greetings.loading")}</Notice>
        ) : greetings.isError ? (
          <Notice state="error">
            <span>{t("greetings.loadFailure")}</span>
            <Button type="button" tone="secondary" onClick={() => void greetings.refetch()}>
              {t("greetings.retry")}
            </Button>
          </Notice>
        ) : greetings.data.length > 0 ? (
          <GreetingList greetings={greetings.data} />
        ) : (
          <Notice state="empty">{t("greetings.empty")}</Notice>
        )}
      </section>
    </main>
  );
}
