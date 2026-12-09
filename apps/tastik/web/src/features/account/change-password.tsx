import { changePasswordSchema } from "@quintal/auth/contracts";
import { FieldError } from "@quintal/ui/shadcn/field";
import { Button, TextField } from "@quintal/ui/web";
import { useChangePassword } from "@tastik/client";
import { useForm } from "@tanstack/react-form";
import { useId, useState, type ReactNode } from "react";
import { useLanguage } from "../../language.tsx";
import { SettingsBlock, SettingsRow } from "../../ui/settings.tsx";
import { accountFailure } from "../sign-in/failure.ts";

function ChangePasswordForm({ onDone }: { onDone: () => void }) {
  const { t } = useLanguage();
  const change = useChangePassword();
  const errorId = useId();
  const [refused, setRefused] = useState<"current" | "new">();
  const form = useForm({
    defaultValues: { currentPassword: "", newPassword: "" },
    onSubmit: ({ value }) => {
      const parsed = changePasswordSchema.safeParse(value);
      if (!parsed.success) {
        setRefused(value.currentPassword === "" ? "current" : "new");
        return;
      }
      change.mutate(parsed.data, { onSuccess: onDone });
    },
  });
  const failure = change.isError ? accountFailure(change.error) : undefined;
  const newRefused = refused === "new" || failure === "signIn.error.invalid_password";
  const problem =
    refused === "current"
      ? t("signIn.error.wrong_password")
      : newRefused
        ? t("signUp.passwordHint")
        : failure === undefined
          ? undefined
          : t(failure);
  const reset = () => {
    setRefused(undefined);
    change.reset();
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
            invalid={problem !== undefined && !newRefused}
            errorId={problem === undefined || newRefused ? undefined : errorId}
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
            invalid={newRefused}
            errorId={newRefused ? errorId : undefined}
          />
        )}
      </form.Field>
      {problem === undefined ? null : <FieldError id={errorId}>{problem}</FieldError>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={change.isPending}>
          {t("changePassword.title")}
        </Button>
        <Button variant="ghost" type="button" onClick={onDone}>
          {t("list.cancel")}
        </Button>
      </div>
    </form>
  );
}

export function PasswordRow({ icon, title }: { icon: ReactNode; title: string }) {
  const { t } = useLanguage();
  const [changing, setChanging] = useState(false);
  if (changing) {
    return (
      <SettingsBlock>
        <ChangePasswordForm onDone={() => setChanging(false)} />
      </SettingsBlock>
    );
  }
  return (
    <SettingsRow
      icon={icon}
      title={title}
      action={
        <Button variant="outline" type="button" onClick={() => setChanging(true)}>
          {t("changePassword.title")}
        </Button>
      }
    />
  );
}
