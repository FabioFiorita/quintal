import { useAnalytics } from "@hello/analytics";
import { useCreateGreeting, useGreetings } from "@hello/client";
import { createGreetingSchema, invalidGreetingNameCode } from "@hello/contracts";
import { useHelloTranslation } from "@hello/i18n";
import { useForm } from "@tanstack/react-form";
import { Button, Heading, Notice, Row, Screen, Surface, TextField } from "../../ui/index.ts";

export function GreetingsScreen() {
  const t = useHelloTranslation();
  const analytics = useAnalytics();
  const greetings = useGreetings();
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

  function submit() {
    if (!form.state.isSubmitting && !creation.isPending) void form.handleSubmit();
  }

  return (
    <Screen>
      <Heading primary>{t("greetings.title")}</Heading>
      <Surface>
        <form.Field name="name">
          {(field) => (
            <TextField
              label={t("greetings.name")}
              value={field.state.value}
              error={
                field.state.meta.errors[0]?.message === invalidGreetingNameCode
                  ? t("greetings.invalidName")
                  : undefined
              }
              onChange={field.handleChange}
              submit={submit}
            />
          )}
        </form.Field>
        <Button
          label={t(creation.isPending ? "greetings.adding" : "greetings.add")}
          busy={creation.isPending}
          onPress={submit}
        />
        {creation.isError && <Notice kind="error">{t("greetings.addFailure")}</Notice>}
      </Surface>
      <Heading>{t("greetings.recent")}</Heading>
      {greetings.isPending || (greetings.isFetching && greetings.isError) ? (
        <Notice kind="loading">{t("greetings.loading")}</Notice>
      ) : greetings.isError ? (
        <Notice
          kind="error"
          action={
            <Button
              secondary
              label={t("greetings.retry")}
              onPress={() => void greetings.refetch()}
            />
          }
        >
          {t("greetings.loadFailure")}
        </Notice>
      ) : greetings.data.length > 0 ? (
        greetings.data.map(({ id, name }) => <Row key={id}>{t("greetings.message", { name })}</Row>)
      ) : (
        <Notice kind="empty">{t("greetings.empty")}</Notice>
      )}
    </Screen>
  );
}
