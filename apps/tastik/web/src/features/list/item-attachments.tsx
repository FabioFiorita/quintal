import {
  attachmentFileQueryOptions,
  attachmentsOf,
  TastikOfflineError,
  useAttachmentFile,
  useAttachmentThumbnail,
  useAttachFiles,
  useDeleteAttachment,
  useSession,
  type AttachProblem,
  useTastikClient,
} from "@tastik/client";
import { isImage, type Attachment, type ListDetail } from "@tastik/contracts";
import { fileSizes, type Translate } from "@tastik/i18n";
import { useQueryClient } from "@tanstack/react-query";
import { useId, useRef, useState } from "react";
import { useLanguage } from "../../language.tsx";
import { useObjectUrl } from "../../ui/hooks/object-url.ts";
import {
  DownloadIcon,
  FileIcon,
  ImageIcon,
  LoaderCircleIcon,
  PlusIcon,
  XIcon,
} from "../../ui/icons.ts";
import { Button, IconButton } from "@quintal/ui/web";
import { Confirm } from "../../ui/confirm.tsx";
import { saveFile } from "../../ui/save-file.ts";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../ui/dialog.tsx";

function attachProblem(t: Translate, { name, code }: AttachProblem) {
  switch (code) {
    case "offline":
      return t("offline.needsConnection");
    case "too_large":
      return t("attachments.tooLarge", { name });
    case "storage_full":
      return t("attachments.storageFull", { name });
    case "owner_lapsed":
      return t("sharing.error.owner_subscription_required");
    case "failed":
      return t("attachments.failed", { name });
  }
}

function openFailure(t: Translate, error: unknown) {
  return error instanceof TastikOfflineError
    ? t("offline.needsConnection")
    : t("attachments.openFailed");
}

export function attachable(files: readonly File[]) {
  return files.map((file) => ({ name: file.name, file }));
}

type AttachFiles = ReturnType<typeof useAttachFiles>;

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
  const [deleting, setDeleting] = useState<{ attachment: Attachment; open: boolean } | null>(null);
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

  async function remove(attachment: Attachment) {
    setProblem(null);
    await removal
      .mutateAsync({ listId: list.id, itemId, attachmentId: attachment.id })
      .catch((error: unknown) => setProblem(openFailure(t, error)));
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
        <IconButton
          label={t("attachments.add")}
          className="-my-1 text-muted-foreground"
          onClick={() => picker.current?.click()}
        >
          <PlusIcon />
        </IconButton>
        <input
          ref={picker}
          type="file"
          multiple
          hidden
          aria-label={t("attachments.add")}
          onChange={(event) => {
            void files.attach(itemId, attachable([...(event.currentTarget.files ?? [])]));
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
                className="flex min-h-12 animate-arrive items-center gap-2.5 rounded-md border p-1"
              >
                <AttachmentPreview
                  listId={list.id}
                  attachment={attachment}
                  onOpen={() => setViewing(attachment)}
                />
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
                  {details.map((detail) => (
                    <span key={detail} className="text-xs text-pretty text-muted-foreground">
                      {detail}
                    </span>
                  ))}
                </div>
                <IconButton
                  label={t("attachments.download", { name: attachment.name })}
                  onClick={() => void download(attachment)}
                >
                  <DownloadIcon />
                </IconButton>
                <IconButton
                  label={t("attachments.delete", { name: attachment.name })}
                  onClick={() => setDeleting({ attachment, open: true })}
                >
                  <XIcon />
                </IconButton>
              </li>
            );
          })}
          {files.adding.map((entry) => (
            <li
              key={entry.id}
              className="flex min-h-12 items-center gap-2.5 rounded-md border border-dashed p-1 text-sm text-muted-foreground"
            >
              <span className={previewFrame}>
                <LoaderCircleIcon className="size-4 animate-spin" aria-hidden="true" />
              </span>
              <span className="truncate">{t("attachments.adding", { name: entry.name })}</span>
            </li>
          ))}
        </ul>
      ) : null}
      {[
        ...files.problems.map((entry) => attachProblem(t, entry)),
        ...(problem === null ? [] : [problem]),
      ].map((message) => (
        <p key={message} role="alert" className="text-sm text-destructive">
          {message}
        </p>
      ))}
      {deleting === null ? null : (
        <Confirm
          open={deleting.open}
          onOpenChange={(open) => setDeleting({ ...deleting, open })}
          title={t("attachments.deleteTitle", { name: deleting.attachment.name })}
          description={t("attachments.deleteDetail")}
          confirm={t("list.deleteConfirm")}
          cancel={t("list.cancel")}
          onConfirm={() => remove(deleting.attachment)}
        />
      )}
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

const previewFrame =
  "flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-sm bg-muted text-muted-foreground";

function AttachmentPreview({
  listId,
  attachment,
  onOpen,
}: {
  listId: string;
  attachment: Attachment;
  onOpen: () => void;
}) {
  const thumbnail = useAttachmentThumbnail(listId, attachment);
  const url = useObjectUrl(thumbnail.data);
  const [broken, setBroken] = useState(false);
  const image = isImage(attachment);
  const Icon = image ? ImageIcon : FileIcon;
  const preview =
    url === undefined || broken ? (
      <Icon className="size-4" aria-hidden="true" />
    ) : (
      <img
        src={url}
        alt=""
        draggable={false}
        onError={() => setBroken(true)}
        className="size-full rounded-sm object-cover outline -outline-offset-1 outline-black/10 dark:outline-white/10"
      />
    );
  if (!image) return <span className={previewFrame}>{preview}</span>;
  return (
    <button
      type="button"
      tabIndex={-1}
      aria-hidden="true"
      onClick={onOpen}
      className={`${previewFrame} cursor-zoom-in`}
    >
      {preview}
    </button>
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
            className="mx-auto max-h-[70dvh] max-w-full rounded-md outline -outline-offset-1 outline-black/10 dark:bg-foreground dark:outline-white/10"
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
