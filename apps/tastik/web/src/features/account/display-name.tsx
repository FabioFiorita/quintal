import { useChangeName, useSession } from "@tastik/client";
import { changeNameSchema } from "@quintal/auth/contracts";
import { useForm, useStore } from "@tanstack/react-form";
import { useId, useState } from "react";
import { useLanguage } from "../../language.tsx";
import { Button } from "@quintal/ui/shadcn/button";
import { FieldError } from "@quintal/ui/shadcn/field";
import { UserIcon } from "../../ui/icons.ts";
import { fieldErrors, hasError } from "../../ui/form.ts";
import { SettingsBlock, SettingsRow } from "../../ui/settings.tsx";
import { TextField } from "@quintal/ui/web";
import { accountFailure } from "../sign-in/failure.ts";

export function DisplayNameForm({
  submit,
  onSaved,
  onCancel,
}: {
  submit: string;
  onSaved: () => void;
  onCancel?: () => void;
}) {
  const { t } = useLanguage();
  const session = useSession();
  const changeName = useChangeName();
  const errorId = useId();
  const form = useForm({
    defaultValues: { name: session.data?.account.name ?? "" },
    validators: { onSubmit: ({ value }) => fieldErrors(changeNameSchema.safeParse(value)) },
    onSubmit: ({ value }) => {
      const parsed = changeNameSchema.safeParse(value);
      if (parsed.success) changeName.mutate(parsed.data, { onSuccess: onSaved });
    },
  });
  const refused = useStore(form.store, (state) => hasError(state.fieldMeta.name));
  const problem = refused
    ? t("signIn.error.invalid_name")
    : changeName.isError
      ? t(accountFailure(changeName.error))
      : undefined;

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
      aria-label={t("displayName.title")}
      className="grid w-full gap-4"
    >
      <form.Field name="name">
        {(name) => (
          <TextField
            label={t("displayName.label")}
            type="name"
            autoComplete="name"
            value={name.state.value}
            onChange={(value) => {
              name.handleChange(value);
              changeName.reset();
            }}
            description={t("displayName.detail")}
            invalid={problem !== undefined}
            errorId={problem === undefined ? undefined : errorId}
            focusOnMount
          />
        )}
      </form.Field>
      {problem === undefined ? null : <FieldError id={errorId}>{problem}</FieldError>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={changeName.isPending}>
          {submit}
        </Button>
        {onCancel ? (
          <Button variant="ghost" type="button" onClick={onCancel}>
            {t("list.cancel")}
          </Button>
        ) : null}
      </div>
    </form>
  );
}

export function DisplayName() {
  const { t } = useLanguage();
  const name = useSession().data?.account.name ?? "";
  const [editing, setEditing] = useState(false);
  if (editing) {
    return (
      <SettingsBlock>
        <DisplayNameForm
          submit={t("list.save")}
          onSaved={() => setEditing(false)}
          onCancel={() => setEditing(false)}
        />
      </SettingsBlock>
    );
  }
  return (
    <SettingsRow
      icon={<UserIcon />}
      title={t("displayName.title")}
      description={name || t("displayName.none")}
      action={
        <Button
          variant="outline"
          type="button"
          aria-label={name ? t("displayName.change") : t("displayName.add")}
          onClick={() => setEditing(true)}
        >
          {name ? t("account.change") : t("try.add")}
        </Button>
      }
    />
  );
}
