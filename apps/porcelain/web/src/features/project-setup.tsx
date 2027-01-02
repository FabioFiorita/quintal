import { type ProjectSetupForm, useProjectSetup } from "@porcelain/client";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@quintal/ui/shadcn/select";
import { TextField } from "@quintal/ui/web";
import { useForm } from "@tanstack/react-form";
import { type ReactNode, useId } from "react";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { Notice } from "@/ui/notice.tsx";
import { Segments } from "@/ui/segments.tsx";
import { Failure } from "./loaded.tsx";

export function SetupCard({ projectId }: { projectId: string }) {
  const language = useLanguage();
  const { t } = language;
  const setup = useProjectSetup(language, projectId);
  if (!setup?.isAsked) return null;
  return (
    <section
      aria-label={setup.title}
      className="flex flex-col gap-4 rounded-xl border bg-raised p-4 shadow-key"
    >
      <div className="grid gap-1">
        <h2 className="text-lg font-semibold text-balance">{setup.title}</h2>
        <p className="text-pretty text-muted-foreground">{t("setup.body")}</p>
      </div>
      <SetupForm key={setup.key} setup={setup} note={t("setup.later")} />
    </section>
  );
}

export function SetupForm({ setup, note }: { setup: ProjectSetupForm; note?: string }) {
  const { t } = useLanguage();
  const { choices, initial, error } = setup;
  const form = useForm({
    defaultValues: initial,
    onSubmit: ({ value }) => setup.onSave(value),
  });
  return (
    <form
      aria-label={setup.title}
      className="grid w-full gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <form.Field name="agent">
        {(field) => (
          <Part title={choices.agent.label}>
            <Segments
              {...choices.agent}
              value={field.state.value}
              onChange={(next) => {
                if (next === "" || next === field.state.value) return;
                field.handleChange(next);
                form.setFieldValue("folder", "");
                form.setFieldValue("model", "usual");
              }}
              className="max-w-full"
            />
          </Part>
        )}
      </form.Field>
      <form.Field name="account">
        {(field) => (
          <Part title={choices.account.label} note={t("setup.account.body")}>
            <Segments
              {...choices.account}
              value={field.state.value}
              onChange={field.handleChange}
              className="max-w-full"
            />
          </Part>
        )}
      </form.Field>
      <form.Subscribe selector={({ values }) => values}>
        {({ agent, account }) =>
          account === "other" && agent !== "" ? (
            <form.Field name="folder">
              {(field) => (
                <TextField
                  type="code"
                  autoComplete="off"
                  value={field.state.value}
                  onChange={field.handleChange}
                  {...setup.folderOf(agent)}
                />
              )}
            </form.Field>
          ) : null
        }
      </form.Subscribe>
      <div className="grid gap-4 sm:grid-cols-2">
        <form.Field name="model">
          {(field) => (
            <form.Subscribe selector={({ values }) => values.agent}>
              {(agent) =>
                agent === "codex" ? (
                  <TextField
                    type="code"
                    autoComplete="off"
                    label={choices.model.label}
                    placeholder={t("setup.usual")}
                    value={field.state.value === "usual" ? "" : field.state.value}
                    onChange={(next) => field.handleChange(next === "" ? "usual" : next)}
                  />
                ) : (
                  <Dropdown
                    {...choices.model}
                    value={field.state.value}
                    onChange={field.handleChange}
                  />
                )
              }
            </form.Subscribe>
          )}
        </form.Field>
        <form.Field name="effort">
          {(field) => (
            <Dropdown {...choices.effort} value={field.state.value} onChange={field.handleChange} />
          )}
        </form.Field>
      </div>
      <form.Field name="finds">
        {(field) => (
          <Part title={choices.finds.label} note={t(`patterns.when.${field.state.value}.body`)}>
            <Segments
              {...choices.finds}
              value={field.state.value}
              onChange={field.handleChange}
              className="max-w-full"
            />
          </Part>
        )}
      </form.Field>
      <form.Field name="asks">
        {(field) => (
          <Part title={choices.asks.label} note={t(`ask.when.${field.state.value}.body`)}>
            <Segments
              {...choices.asks}
              value={field.state.value}
              onChange={field.handleChange}
              className="max-w-full"
            />
          </Part>
        )}
      </form.Field>
      {error ? (
        <Notice className="w-full">
          <Failure error={error} />
        </Notice>
      ) : null}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <form.Subscribe selector={({ values }) => setup.canSave(values)}>
          {(canSave) => (
            <Button type="submit" variant="default" disabled={!canSave} loading={setup.isSaving}>
              {setup.save}
            </Button>
          )}
        </form.Subscribe>
        {note ? <p className="text-sm text-muted-foreground">{note}</p> : null}
      </div>
    </form>
  );
}

function Part({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <div className="grid justify-items-start gap-2">
      <p className="text-sm font-medium">{title}</p>
      {children}
      {note ? <p className="text-sm text-pretty text-muted-foreground">{note}</p> : null}
    </div>
  );
}

function Dropdown<Value extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { readonly value: Value; readonly label: string }[];
  value: Value;
  onChange: (value: Value) => void;
}) {
  const id = useId();
  return (
    <div className="grid content-start gap-2">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <Select
        items={[...options]}
        value={value}
        onValueChange={(next) => {
          const chosen = options.find((option) => option.value === next);
          if (chosen) onChange(chosen.value);
        }}
      >
        <SelectTrigger id={id} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
