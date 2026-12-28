import { useAddProject, useMachine } from "@porcelain/client";
import { createProjectSchema } from "@porcelain/contracts";
import { TextField } from "@quintal/ui/web";
import { useForm } from "@tanstack/react-form";
import { Failure } from "@/features/loaded.tsx";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/ui/dialog.tsx";
import { Notice } from "@/ui/notice.tsx";

export function AddProject({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useLanguage();
  return (
    <Dialog open={open} onOpenChange={(next) => (next ? undefined : onClose())}>
      <DialogContent closeLabel={t("app.close")}>
        <ProjectForm onDone={onClose} />
      </DialogContent>
    </Dialog>
  );
}

function ProjectForm({ onDone }: { onDone: () => void }) {
  const { t } = useLanguage();
  const add = useAddProject();
  const { data: machine } = useMachine();
  const form = useForm({
    defaultValues: { name: "", repoPath: "" },
    validators: { onSubmit: createProjectSchema.pick({ name: true, repoPath: true }) },
    onSubmit: ({ value }) => add.mutate(value, { onSuccess: onDone }),
  });
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
      className="flex flex-col gap-5"
    >
      <DialogHeader>
        <DialogTitle>{t("project.add")}</DialogTitle>
        <DialogDescription>{t("project.add.body")}</DialogDescription>
      </DialogHeader>
      <form.Field name="name">
        {(field) => (
          <TextField
            label={t("project.name")}
            type="name"
            autoComplete="off"
            focusOnMount
            value={field.state.value}
            onChange={field.handleChange}
          />
        )}
      </form.Field>
      <form.Field name="repoPath">
        {(field) => (
          <TextField
            label={t("project.folder")}
            description={t("project.folder.on", { machine: machine?.name ?? "Porcelain" })}
            placeholder="/home/you/code/project"
            type="code"
            autoComplete="off"
            value={field.state.value}
            onChange={field.handleChange}
          />
        )}
      </form.Field>
      {add.isError ? (
        <Notice>
          <Failure error={add.error} />
        </Notice>
      ) : null}
      <DialogFooter>
        <form.Subscribe selector={({ values }) => values.name.trim() && values.repoPath.trim()}>
          {(ready) => (
            <Button type="submit" variant="default" disabled={!ready} loading={add.isPending}>
              {t("project.add")}
            </Button>
          )}
        </form.Subscribe>
      </DialogFooter>
    </form>
  );
}
