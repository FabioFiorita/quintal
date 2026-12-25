import {
  attachmentDetails,
  attachmentProblems,
  attachmentsOf,
  openFailure,
  useAttachmentFile,
  useAttachmentThumbnail,
  useAttachFiles,
  useKeptAttachments,
  useSession,
} from "@tastik/client";
import { isImage, type Attachment, type ListDetail } from "@tastik/contracts";
import { useId, useRef, useState } from "react";
import { useLanguage } from "../../language.tsx";
import { BlobImage } from "../../ui/blob-image.tsx";
import {
  DownloadIcon,
  FileIcon,
  ImageIcon,
  LoaderCircleIcon,
  PlusIcon,
  XIcon,
} from "../../ui/icons.ts";
import { Button, IconButton, FormProblem } from "@quintal/ui/web";
import { Confirm } from "../../ui/confirm.tsx";
import { saveFile } from "../../ui/save-file.ts";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../ui/dialog.tsx";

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
  const kept = useKeptAttachments(list.id);
  const [viewing, setViewing] = useState<Attachment | null>(null);
  const [deleting, setDeleting] = useState<{ attachment: Attachment; open: boolean } | null>(null);
  const attachments = attachmentsOf(list.attachments, itemId);
  const you = session.data?.account.id;

  const download = (attachment: Attachment) =>
    kept.open(attachment, (file) => saveFile(file, attachment.name));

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
            const details = attachmentDetails(t, locale, attachment, you);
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
      {attachmentProblems(t, files.problems, kept.failure).map((message) => (
        <FormProblem key={message} message={message} />
      ))}
      {deleting === null ? null : (
        <Confirm
          open={deleting.open}
          onOpenChange={(open) => setDeleting({ ...deleting, open })}
          title={t("attachments.deleteTitle", { name: deleting.attachment.name })}
          description={t("attachments.deleteDetail")}
          confirm={t("list.deleteConfirm")}
          cancel={t("app.cancel")}
          onConfirm={() => kept.remove(deleting.attachment)}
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

export function attachable(files: readonly File[]) {
  return files.map((file) => ({ name: file.name, file }));
}

type AttachFiles = ReturnType<typeof useAttachFiles>;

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
  const [broken, setBroken] = useState(false);
  const image = isImage(attachment);
  const Icon = image ? ImageIcon : FileIcon;
  const preview =
    thumbnail.data === undefined || broken ? (
      <Icon className="size-4" aria-hidden="true" />
    ) : (
      <BlobImage
        blob={thumbnail.data}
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
          <FormProblem message={openFailure(t, file.error)} />
        ) : broken ? (
          <p className="text-sm text-muted-foreground">{t("attachments.cantShow")}</p>
        ) : file.data === undefined ? (
          <LoaderCircleIcon className="mx-auto size-6 animate-spin text-muted-foreground" />
        ) : (
          <BlobImage
            blob={file.data}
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
