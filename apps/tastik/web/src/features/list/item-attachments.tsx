import {
  attachmentFileQueryOptions,
  attachmentsOf,
  isImage,
  TastikApiError,
  TastikOfflineError,
  useAddAttachment,
  useAttachmentFile,
  useDeleteAttachment,
  useNewId,
  useSession,
  useTastikClient,
} from "@tastik/client";
import { limits, type Attachment, type ListDetail } from "@tastik/contracts";
import { fileSizes, type Translate } from "@tastik/i18n";
import { useQueryClient } from "@tanstack/react-query";
import { useId, useRef, useState } from "react";
import { useLanguage } from "../../language.tsx";
import { useObjectUrl } from "../../ui/hooks/object-url.ts";
import { DownloadIcon, FileIcon, ImageIcon, LoaderCircleIcon, XIcon } from "../../ui/icons.ts";
import { saveFile } from "../../ui/save-file.ts";
import { Button } from "../../ui/shadcn/button.tsx";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../ui/dialog.tsx";

function addFailure(t: Translate, error: unknown, name: string) {
  if (error instanceof TastikOfflineError) return t("offline.needsConnection");
  const code = error instanceof TastikApiError ? error.body.error : undefined;
  if (code === "file_too_large") return t("attachments.tooLarge", { name });
  if (code === "storage_limit_exceeded") return t("attachments.storageFull", { name });
  return t("attachments.failed", { name });
}

function openFailure(t: Translate, error: unknown) {
  return error instanceof TastikOfflineError
    ? t("offline.needsConnection")
    : t("attachments.openFailed");
}

export function useAttachFiles(listId: string, itemId: string) {
  const { t } = useLanguage();
  const addition = useAddAttachment();
  const newId = useNewId();
  const [adding, setAdding] = useState<readonly { id: string; name: string }[]>([]);
  const [problems, setProblems] = useState<readonly string[]>([]);

  async function attachOne(file: File) {
    const name = file.name.trim() === "" ? "file" : file.name;
    if (file.size > limits.attachmentBytes) {
      setProblems((current) => [...current, t("attachments.tooLarge", { name })]);
      return;
    }
    const id = newId();
    setAdding((current) => [...current, { id, name }]);
    const failure = await addition
      .mutateAsync({ listId, itemId, attachment: { id, name, file } })
      .then(
        () => null,
        (error: unknown) => addFailure(t, error, name),
      );
    setAdding((current) => current.filter((entry) => entry.id !== id));
    if (failure !== null) setProblems((current) => [...current, failure]);
  }

  function attach(files: readonly File[]) {
    if (files.length === 0) return;
    setProblems([]);
    for (const file of files) void attachOne(file);
  }

  return { attach, adding, problems };
}

export type AttachFiles = ReturnType<typeof useAttachFiles>;

export function ItemAttachments({
  list,
  itemId,
  files,
  dropping,
}: {
  list: ListDetail;
  itemId: string;
  files: AttachFiles;
  dropping: boolean;
}) {
  const { t, locale } = useLanguage();
  const heading = useId();
  const picker = useRef<HTMLInputElement>(null);
  const session = useSession();
  const client = useTastikClient();
  const queryClient = useQueryClient();
  const removal = useDeleteAttachment();
  const [viewing, setViewing] = useState<Attachment | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const size = fileSizes(locale);
  const attachments = attachmentsOf(list.attachments, itemId);
  const you = session.data?.account.id;

  async function download(attachment: Attachment) {
    setProblem(null);
    try {
      const file = await queryClient.fetchQuery(
        attachmentFileQueryOptions(client, list.id, attachment),
      );
      saveFile(file, attachment.name);
    } catch (error) {
      setProblem(openFailure(t, error));
    }
  }

  function remove(attachment: Attachment) {
    setProblem(null);
    removal.mutate(
      { listId: list.id, itemId, attachmentId: attachment.id },
      { onError: (error) => setProblem(openFailure(t, error)) },
    );
  }

  return (
    <section
      aria-labelledby={heading}
      data-dropping={dropping || undefined}
      className="grid gap-2 rounded-lg outline-offset-4 data-dropping:outline-2 data-dropping:outline-primary data-dropping:outline-dashed"
    >
      <div className="flex items-center justify-between gap-2">
        <h3 id={heading} className="text-sm font-medium">
          {t("attachments.title")}
        </h3>
        <Button type="button" variant="outline" size="sm" onClick={() => picker.current?.click()}>
          {t("attachments.add")}
        </Button>
        <input
          ref={picker}
          type="file"
          multiple
          hidden
          aria-label={t("attachments.add")}
          onChange={(event) => {
            files.attach([...(event.currentTarget.files ?? [])]);
            event.currentTarget.value = "";
          }}
        />
      </div>
      <p className="text-sm text-muted-foreground">
        {dropping ? t("attachments.dropHere") : t("attachments.hint")}
      </p>
      {attachments.length > 0 || files.adding.length > 0 ? (
        <ul className="grid gap-1">
          {attachments.map((attachment) => {
            const image = isImage(attachment);
            const details = [
              size(attachment.size),
              attachment.addedBy === you ? t("attachments.addedByYou") : null,
            ].filter((detail) => detail !== null);
            return (
              <li
                key={attachment.id}
                className="flex min-h-12 animate-arrive items-center gap-2 rounded-md border py-1 pr-1 pl-2.5"
              >
                {image ? (
                  <ImageIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                ) : (
                  <FileIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                )}
                <div className="grid min-w-0 flex-1">
                  {image ? (
                    <button
                      type="button"
                      onClick={() => setViewing(attachment)}
                      aria-label={t("attachments.open", { name: attachment.name })}
                      className="truncate rounded-sm text-left text-sm underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      {attachment.name}
                    </button>
                  ) : (
                    <span className="truncate text-sm">{attachment.name}</span>
                  )}
                  <span className="truncate text-xs text-muted-foreground">
                    {details.join(" · ")}
                  </span>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t("attachments.download", { name: attachment.name })}
                  onClick={() => void download(attachment)}
                >
                  <DownloadIcon />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t("attachments.delete", { name: attachment.name })}
                  onClick={() => remove(attachment)}
                >
                  <XIcon />
                </Button>
              </li>
            );
          })}
          {files.adding.map((entry) => (
            <li
              key={entry.id}
              className="flex min-h-12 items-center gap-2 rounded-md border border-dashed py-1 pr-1 pl-2.5 text-sm text-muted-foreground"
            >
              <LoaderCircleIcon className="size-4 shrink-0 animate-spin" aria-hidden="true" />
              <span className="truncate">{t("attachments.adding", { name: entry.name })}</span>
            </li>
          ))}
        </ul>
      ) : null}
      {[...files.problems, ...(problem === null ? [] : [problem])].map((message) => (
        <p key={message} role="alert" className="text-sm text-destructive">
          {message}
        </p>
      ))}
      {viewing === null ? null : (
        <ImageViewer
          listId={list.id}
          attachment={viewing}
          onDownload={() => void download(viewing)}
          onClose={() => setViewing(null)}
        />
      )}
    </section>
  );
}

function ImageViewer({
  listId,
  attachment,
  onDownload,
  onClose,
}: {
  listId: string;
  attachment: Attachment;
  onDownload: () => void;
  onClose: () => void;
}) {
  const { t } = useLanguage();
  const file = useAttachmentFile(listId, attachment);
  const url = useObjectUrl(file.data);
  const [broken, setBroken] = useState(false);

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent closeLabel={t("app.close")} container={document.body} className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="truncate pr-8">{attachment.name}</DialogTitle>
        </DialogHeader>
        {file.isError ? (
          <p role="alert" className="text-sm text-destructive">
            {openFailure(t, file.error)}
          </p>
        ) : broken ? (
          <p className="text-sm text-muted-foreground">{t("attachments.cantShow")}</p>
        ) : url === undefined ? (
          <LoaderCircleIcon className="mx-auto size-6 animate-spin text-muted-foreground" />
        ) : (
          <img
            src={url}
            alt={attachment.name}
            onError={() => setBroken(true)}
            className="mx-auto max-h-[70dvh] max-w-full rounded-md dark:bg-foreground"
          />
        )}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onDownload}>
            <DownloadIcon aria-hidden="true" />
            {t("attachments.downloadButton")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
