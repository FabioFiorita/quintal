import { useChangeName, useSession } from "@tastik/client";
import { useState, type FormEvent, type ReactNode } from "react";
import { useLanguage } from "../../language.tsx";
import { Button } from "../../ui/shadcn/button.tsx";
import { Card, CardContent, CardHeader, CardTitle } from "../../ui/shadcn/card.tsx";
import { TextField } from "../../ui/text-field.tsx";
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
  const [name, setName] = useState(session.data?.account.name ?? "");

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    changeName.mutate({ name }, { onSuccess: onSaved });
  }

  return (
    <form
      noValidate
      onSubmit={save}
      aria-label={t("displayName.title")}
      className="grid w-full gap-4"
    >
      <TextField
        label={t("displayName.label")}
        type="name"
        autoComplete="name"
        value={name}
        onChange={(value) => {
          setName(value);
          changeName.reset();
        }}
        description={t("displayName.detail")}
        invalid={changeName.isError}
        focusOnMount
      />
      {changeName.isError ? (
        <p role="alert" className="text-sm text-destructive">
          {t(accountFailure(changeName.error))}
        </p>
      ) : null}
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
  let content: ReactNode;
  if (editing) {
    content = (
      <DisplayNameForm
        submit={t("displayName.save")}
        onSaved={() => setEditing(false)}
        onCancel={() => setEditing(false)}
      />
    );
  } else {
    content = (
      <>
        <p className={name ? "max-w-full break-words" : "text-muted-foreground"}>
          {name || t("displayName.none")}
        </p>
        <Button variant="outline" type="button" onClick={() => setEditing(true)}>
          {name ? t("displayName.change") : t("displayName.add")}
        </Button>
      </>
    );
  }
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("displayName.title")}</CardTitle>
      </CardHeader>
      <CardContent className="grid justify-items-start gap-2">{content}</CardContent>
    </Card>
  );
}
