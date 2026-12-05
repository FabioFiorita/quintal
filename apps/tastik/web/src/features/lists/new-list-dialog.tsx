import { useCreateList, useDescribeList, useNewId } from "@tastik/client";
import {
  createListSchema,
  describeListSchema,
  invalidNameCode,
  listKinds,
  type ListKind,
} from "@tastik/contracts";
import { useNavigate } from "@tanstack/react-router";
import { useRef, useState, type FormEvent } from "react";
import { useIntegrations } from "../../integrations/index.tsx";
import { useLanguage } from "../../language.tsx";
import { BusyLabel } from "../../ui/busy-label.tsx";
import { RadioChoice } from "../../ui/radio-choice.tsx";
import { Button } from "@quintal/ui/shadcn/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../ui/dialog.tsx";
import { Input } from "@quintal/ui/shadcn/input";
import { ToggleGroup, ToggleGroupItem } from "@quintal/ui/shadcn/toggle-group";
import { aiFailure, saveFailure } from "../saving.ts";

const ways = ["name", "describe"] as const;
type Way = (typeof ways)[number];

export function NewListDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t, locale } = useLanguage();
  const { analytics } = useIntegrations();
  const navigate = useNavigate();
  const creation = useCreateList();
  const description = useDescribeList();
  const newId = useNewId();
  const [way, setWay] = useState<Way>("name");
  const [name, setName] = useState("");
  const [described, setDescribed] = useState("");
  const field = useRef<HTMLInputElement>(null);
  const [kind, setKind] = useState<ListKind>("simple");
  const [invalid, setInvalid] = useState(false);
  const pending = creation.isPending || description.isPending;

  function show(list: { id: string; kind: ListKind }) {
    onOpenChange(false);
    analytics.listCreated(list.kind);
    void navigate({ to: "/lists/$listId", params: { listId: list.id } });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    if (way === "describe") {
      const parsed = describeListSchema.safeParse({ id: newId(), description: described });
      if (!parsed.success) return;
      description.mutate(parsed.data, {
        onSuccess: (list) => {
          setDescribed("");
          show(list);
        },
      });
      return;
    }
    const parsed = createListSchema.safeParse({ id: newId(), name, kind });
    if (!parsed.success) {
      setInvalid(parsed.error.issues.some((issue) => issue.message === invalidNameCode));
      return;
    }
    setInvalid(false);
    creation.mutate(parsed.data, {
      onSuccess: (list) => {
        setName("");
        show(list);
      },
    });
  }

  const problem =
    way === "describe"
      ? description.isError
        ? aiFailure(t, locale, description.error, "lists.describeFailed")
        : undefined
      : creation.isError
        ? t(saveFailure(creation.error))
        : undefined;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-h-[90dvh] overflow-y-auto sm:max-w-md"
        closeLabel={t("app.close")}
        initialFocus={() => field.current}
      >
        <DialogHeader>
          <DialogTitle id="new-list">{t("lists.new")}</DialogTitle>
        </DialogHeader>
        <form noValidate onSubmit={submit} aria-labelledby="new-list" className="grid gap-4">
          <ToggleGroup
            aria-label={t("lists.new")}
            value={[way]}
            deselectable={false}
            variant="outline"
            className="w-full"
            onValueChange={(next) => {
              const chosen = ways.find((option) => option === next[0]);
              if (chosen) setWay(chosen);
            }}
          >
            {ways.map((option) => (
              <ToggleGroupItem key={option} value={option} className="flex-1">
                {t(option === "name" ? "lists.nameIt" : "lists.describeIt")}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          {way === "describe" ? (
            <Input
              ref={field}
              value={described}
              readOnly={description.isPending}
              onChange={(event) => {
                setDescribed(event.currentTarget.value);
                if (description.isError) description.reset();
              }}
              aria-label={t("lists.description")}
              placeholder={t("lists.descriptionPlaceholder")}
              autoComplete="off"
            />
          ) : (
            <>
              <Input
                ref={field}
                value={name}
                onChange={(event) => {
                  setName(event.currentTarget.value);
                  setInvalid(false);
                }}
                aria-label={t("lists.name")}
                placeholder={t("lists.namePlaceholder")}
                aria-invalid={invalid || undefined}
                aria-description={invalid ? t("lists.invalidName") : undefined}
                autoComplete="off"
              />
              {invalid ? (
                <p role="alert" className="text-sm text-destructive">
                  {t("lists.invalidName")}
                </p>
              ) : null}
              <RadioChoice
                label={t("try.kinds")}
                value={kind}
                options={listKinds.map((value) => ({ value, label: t(`try.kind.${value}`) }))}
                onValueChange={setKind}
              />
            </>
          )}
          {problem === undefined ? null : (
            <p role="alert" className="text-sm text-destructive">
              {problem}
            </p>
          )}
          <DialogFooter>
            <Button type="submit" disabled={pending} aria-busy={pending || undefined}>
              <BusyLabel busy={description.isPending}>{t("lists.create")}</BusyLabel>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
