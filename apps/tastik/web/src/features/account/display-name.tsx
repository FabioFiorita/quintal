import { useChangeName, useSession } from "@tastik/client";
import { changeNameSchema } from "@quintal/auth/contracts";
import { useForm, useSelector } from "@tanstack/react-form";
import { useState } from "react";
import { useLanguage } from "../../language.tsx";
import { UserIcon } from "../../ui/icons.ts";
import { SettingsBlock, SettingsRow } from "../../ui/settings.tsx";
import { Button, hasError, TextField } from "@quintal/ui/web";
import { accountProblem } from "../sign-in/failure.ts";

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
  const form = useForm({
    defaultValues: { name: session.data?.account.name ?? "" },
    validators: { onSubmit: changeNameSchema },
    onSubmit: ({ value }) => changeName.mutate(value, { onSuccess: onSaved }),
  });
  const refused = useSelector(form.store, (state) => hasError(state.fieldMeta.name));
  const problem = refused
    ? t("signIn.error.invalid_name")
    : changeName.isError
      ? accountProblem(t, changeName.error)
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
            error={problem}
            focusOnMount
          />
        )}
      </form.Field>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={changeName.isPending}>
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
