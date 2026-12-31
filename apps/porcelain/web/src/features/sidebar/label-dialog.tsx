import { Input } from "@quintal/ui/shadcn/input";
import { useForm } from "@tanstack/react-form";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@quintal/ui/shadcn/dialog";
import { DialogContent } from "@quintal/ui/web";

export function LabelDialog({
  open,
  onOpen,
  onAdd,
}: {
  open: boolean;
  onOpen: (open: boolean) => void;
  onAdd: (label: string) => void;
}) {
  const { t } = useLanguage();
  const form = useForm({
    defaultValues: { label: "" },
    onSubmit: ({ value }) => {
      form.reset();
      onOpen(false);
      onAdd(value.label.trim());
    },
  });
  return (
    <Dialog open={open} onOpenChange={onOpen}>
      <DialogContent closeLabel={t("app.close")}>
        <DialogHeader>
          <DialogTitle>{t("labels.name")}</DialogTitle>
          <DialogDescription>{t("labels.body")}</DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-5"
          onSubmit={(event) => {
            event.preventDefault();
            void form.handleSubmit();
          }}
        >
          <form.Field name="label">
            {(field) => (
              <>
                <Input
                  aria-label={t("labels.name")}
                  className="bg-raised"
                  maxLength={40}
                  autoComplete="off"
                  value={field.state.value}
                  onChange={(event) => field.handleChange(event.currentTarget.value)}
                />
                <DialogFooter>
                  <Button
                    type="submit"
                    variant="default"
                    disabled={field.state.value.trim() === ""}
                  >
                    {t("labels.add")}
                  </Button>
                </DialogFooter>
              </>
            )}
          </form.Field>
        </form>
      </DialogContent>
    </Dialog>
  );
}
