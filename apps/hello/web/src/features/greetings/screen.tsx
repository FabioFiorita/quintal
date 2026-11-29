import { useCreateGreeting, useGreetings } from "@hello/client";
import { createGreetingSchema } from "@hello/contracts";
import { useForm } from "@tanstack/react-form";
import { Button, GreetingList, GreetingMark, Notice, TextField } from "../../ui/index.tsx";

export function GreetingsScreen() {
  const greetings = useGreetings();
  const creation = useCreateGreeting();
  const form = useForm({
    defaultValues: { name: "" },
    validators: { onSubmit: createGreetingSchema },
    onSubmit: async ({ value, formApi }) => {
      try {
        await creation.mutateAsync(value);
        formApi.reset();
      } catch {
        // The mutation's error is rendered beside the form.
      }
    },
  });

  return (
    <main className="mx-auto max-w-2xl px-4 pt-10 pb-12 sm:px-8 sm:pt-16">
      <header className="mb-7 space-y-3">
        <GreetingMark />
        <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">Greetings</h1>
      </header>
      <form
        className="space-y-3 rounded-2xl border border-border bg-surface p-4 sm:p-5"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (!form.state.isSubmitting) void form.handleSubmit();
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
          <form.Subscribe selector={(state) => state.isSubmitting}>
            {(submitting) => (
              <Button type="submit" busy={submitting} className="w-full sm:mt-7 sm:w-auto">
                Add greeting
              </Button>
            )}
          </form.Subscribe>
        </div>
        {creation.isError && (
          <p role="alert" className="text-sm text-danger">
            Could not add the greeting. Try again.
          </p>
        )}
      </form>
      <section aria-labelledby="recent-greetings" className="mt-8 space-y-3">
        <h2 id="recent-greetings" className="text-lg font-semibold">
          Recent greetings
        </h2>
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
