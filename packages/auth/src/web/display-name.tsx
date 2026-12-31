import { Button, hasError, SettingsBlock, SettingsRow, TextField } from "@quintal/ui/web";
import { useForm, useSelector } from "@tanstack/react-form";
import { UserIcon } from "lucide-react";
import { useState } from "react";
import { changeNameSchema } from "../contracts/schemas.ts";
import type { AccountResult } from "./account-app.ts";
import { useWebAccountLanguage } from "./account-language.ts";

interface Naming {
  name: string;
  detail: string | undefined;
  changeName: AccountResult<"useChangeName">;
}

export interface DisplayNameFormProps {
  submit: string;
  onSaved: () => void;
  onCancel?: () => void;
}

export function DisplayNameForm({
  name: current,
  detail,
  changeName,
  submit,
  onSaved,
  onCancel,
}: Naming & DisplayNameFormProps) {
  const { t, problemText } = useWebAccountLanguage();
  const form = useForm({
    defaultValues: { name: current },
    validators: { onSubmit: changeNameSchema },
    onSubmit: ({ value }) => changeName.mutate(value, { onSuccess: onSaved }),
  });
  const refused = useSelector(form.store, (state) => hasError(state.fieldMeta.name));
  const problem = refused
    ? t("signIn.error.invalid_name")
    : changeName.isError
      ? problemText(changeName.error)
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
            description={detail}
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
            {t("app.cancel")}
          </Button>
        ) : null}
      </div>
    </form>
  );
}

export function DisplayName({ name, detail, changeName }: Naming) {
  const { t } = useWebAccountLanguage();
  const [editing, setEditing] = useState(false);
  if (editing) {
    return (
      <SettingsBlock>
        <DisplayNameForm
          name={name}
          detail={detail}
          changeName={changeName}
          submit={t("displayName.save")}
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
          onClick={() => {
            changeName.reset();
            setEditing(true);
          }}
        >
          {name ? t("account.change") : t("account.add")}
        </Button>
      }
    />
  );
}
