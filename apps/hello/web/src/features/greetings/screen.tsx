import { useCreateGreeting, useGreetings } from "@hello/client";
import { createGreetingSchema } from "@hello/contracts";
import { useForm } from "@tanstack/react-form";
import { Button, Heading, Notice, Surface, TextField } from "../../ui/index.ts";
import { GreetingList } from "./greeting-list.tsx";
import { GreetingMark } from "./greeting-mark.tsx";

export function GreetingsScreen() {
  const greetings = useGreetings();
  const creation = useCreateGreeting();
  const form = useForm({
    defaultValues: { name: "" },
    validators: { onSubmit: createGreetingSchema },
    onSubmit: ({ value, formApi }) => {
      creation.mutate(value, { onSuccess: () => formApi.reset() });
    },
  });

  return (
    <main className="mx-auto max-w-2xl px-4 pt-10 pb-12 sm:px-8 sm:pt-16">
      <header className="mb-7 space-y-3">
        <GreetingMark />
        <Heading level={1}>Greetings</Heading>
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
                  label="Name"
                  value={field.state.value}
                  error={field.state.meta.errors[0]?.message}
                  onChange={(event) => field.handleChange(event.target.value)}
                />
              )}
            </form.Field>
            <Button
              type="submit"
              busy={creation.isPending}
              busyLabel="Adding…"
              className="w-full sm:mt-7 sm:w-auto"
            >
              Add greeting
            </Button>
          </div>
          {creation.isError && (
            <Notice state="error" inline>
              Could not add the greeting. Try again.
            </Notice>
          )}
        </form>
      </Surface>
      <section aria-labelledby="recent-greetings" className="mt-8 space-y-3">
        <Heading level={2} id="recent-greetings">
          Recent greetings
        </Heading>
        {greetings.isPending || (greetings.isFetching && greetings.isError) ? (
          <Notice state="loading">Loading greetings…</Notice>
        ) : greetings.isError ? (
          <Notice state="error">
            <span>Could not load greetings.</span>
            <Button type="button" tone="secondary" onClick={() => void greetings.refetch()}>
              Retry
            </Button>
          </Notice>
        ) : greetings.data.length > 0 ? (
          <GreetingList greetings={greetings.data} />
        ) : (
          <Notice state="empty">No greetings yet.</Notice>
        )}
      </section>
    </main>
  );
}
