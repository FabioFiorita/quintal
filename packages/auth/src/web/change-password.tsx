import { Button, SettingsBlock, SettingsRow, TextField } from "@quintal/ui/web";
import { useForm } from "@tanstack/react-form";
import { useState, type ReactNode } from "react";
import { accountFailure } from "../client/account-failure.ts";
import { changePasswordSchema } from "../contracts/schemas.ts";
import type { AccountResult } from "./account-app.ts";
import { useWebAccountLanguage } from "./account-language.ts";

type ChangePassword = AccountResult<"useChangePassword">;

export function PasswordRow({
  icon,
  title,
  changePassword,
}: {
  icon: ReactNode;
  title: string;
  changePassword: ChangePassword;
}) {
  const { t } = useWebAccountLanguage();
  const [changing, setChanging] = useState(false);
  if (changing) {
    return (
      <SettingsBlock>
        <ChangePasswordForm changePassword={changePassword} onDone={() => setChanging(false)} />
      </SettingsBlock>
    );
  }
  return (
    <SettingsRow
      icon={icon}
      title={title}
      action={
        <Button
          variant="outline"
          type="button"
          onClick={() => {
            changePassword.reset();
            setChanging(true);
          }}
        >
          {t("changePassword.title")}
        </Button>
      }
    />
  );
}

function ChangePasswordForm({
  changePassword,
  onDone,
}: {
  changePassword: ChangePassword;
  onDone: () => void;
}) {
  const { t, problemText } = useWebAccountLanguage();
  const [refused, setRefused] = useState<"current" | "new">();
  const form = useForm({
    defaultValues: { currentPassword: "", newPassword: "" },
    onSubmit: ({ value }) => {
      const parsed = changePasswordSchema.safeParse(value);
      if (!parsed.success) {
        setRefused(value.currentPassword === "" ? "current" : "new");
        return;
      }
      changePassword.mutate(parsed.data, { onSuccess: onDone });
    },
  });
  const newRefused =
    refused === "new" || accountFailure(changePassword.error) === "invalid_password";
  const problem =
    refused === "current"
      ? t("signIn.error.wrong_password")
      : newRefused
        ? t("signUp.passwordHint")
        : changePassword.isError
          ? problemText(changePassword.error)
          : undefined;
  const reset = () => {
    setRefused(undefined);
    changePassword.reset();
  };

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
      aria-label={t("changePassword.title")}
      className="grid w-full gap-4"
    >
      <form.Field name="currentPassword">
        {(field) => (
          <TextField
            label={t("changePassword.current")}
            type="password"
            autoComplete="current-password"
            value={field.state.value}
            onChange={(value) => {
              field.handleChange(value);
              reset();
            }}
            error={newRefused ? undefined : problem}
            focusOnMount
          />
        )}
      </form.Field>
      <form.Field name="newPassword">
        {(field) => (
          <TextField
            label={t("changePassword.new")}
            type="password"
            autoComplete="new-password"
            value={field.state.value}
            onChange={(value) => {
              field.handleChange(value);
              reset();
            }}
            description={newRefused ? undefined : t("signUp.passwordHint")}
            error={newRefused ? problem : undefined}
          />
        )}
      </form.Field>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={changePassword.isPending}>
          {t("changePassword.title")}
        </Button>
        <Button variant="ghost" type="button" onClick={onDone}>
          {t("app.cancel")}
        </Button>
      </div>
    </form>
  );
}
