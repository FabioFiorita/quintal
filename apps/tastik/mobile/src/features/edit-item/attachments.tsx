import {
  attachmentFileQueryOptions,
  attachmentsOf,
  attachmentThumbnailQueryOptions,
  attachmentTooLarge,
  TastikOfflineError,
  useAttachFiles,
  useDeleteAttachment,
  useList,
  useSession,
  useTastikClient,
  type AttachProblem,
} from "@tastik/client";
import { hasThumbnail, isImage, type Attachment } from "@tastik/contracts";
import { fileSizes, type Translate } from "@tastik/i18n";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { Image, Pressable, View } from "react-native";
import type { FileSource, PickedFile } from "../../integrations/files/files.ts";
import { useIntegrations } from "../../integrations/provider.ts";
import { refusedForSubscription } from "../lists/problems.ts";
import { Button, Icon, IconButton, Sheet, SheetOption, Text, useLanguage } from "../../ui/index.ts";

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

const sources = [
  { source: "camera", label: "attachments.fromCamera" },
  { source: "library", label: "attachments.fromLibrary" },
  { source: "files", label: "attachments.fromFiles" },
] as const satisfies readonly { source: FileSource; label: string }[];

function FilesSection({
  onPicked,
  messages,
  children,
}: {
  onPicked: (files: readonly PickedFile[]) => void;
  messages: readonly string[];
  children: ReactNode;
}) {
  const { t } = useLanguage();
  const { files: device } = useIntegrations();
  const [choosing, setChoosing] = useState(false);
  const [chosen, setChosen] = useState<FileSource | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  function choose(source: FileSource) {
    setChosen(source);
    setChoosing(false);
  }

  async function pickChosen() {
    if (chosen === null) return;
    setChosen(null);
    setProblem(null);
    const picked = await device.pick(chosen).catch(() => null);
    if (picked === null) setProblem(t("attachments.pickFailed"));
    else if ("denied" in picked) setProblem(t("attachments.cameraDenied"));
    else onPicked(picked.files);
  }

  return (
    <View className="gap-2">
      <View className="flex-row items-center justify-between">
        <Text variant="label">{t("attachments.title")}</Text>
        <View className="-my-2.5 -mr-2">
          <IconButton
            icon="plus"
            tone="quiet"
            label={t("attachments.add")}
            onPress={() => {
              setProblem(null);
              setChoosing(true);
            }}
          />
        </View>
      </View>
      <Text variant="quiet">{t("attachments.limit")}</Text>
      {children}
      {[...messages, ...(problem === null ? [] : [problem])].map((message) => (
        <Text key={message} variant="error">
          {message}
        </Text>
      ))}
      <Sheet
        open={choosing}
        title={t("attachments.add")}
        closeLabel={t("app.close")}
        onClose={() => setChoosing(false)}
        onClosed={() => void pickChosen()}
      >
        {sources.map(({ source, label }) => (
          <SheetOption key={source} label={t(label)} onPress={() => choose(source)} />
        ))}
      </Sheet>
    </View>
  );
}

function AddingRows({ adding }: { adding: readonly { id: string; name: string }[] }) {
  const { t } = useLanguage();
  return adding.map((entry) => (
    <View
      key={entry.id}
      className="min-h-14 flex-row items-center rounded-2xl border border-dashed border-border px-3"
    >
      <Text variant="quiet" lines={1}>
        {t("attachments.adding", { name: entry.name })}
      </Text>
    </View>
  ));
}

export function ItemAttachments({ listId, itemId }: { listId: string; itemId: string }) {
  const { t, locale } = useLanguage();
  const { files: device } = useIntegrations();
  const list = useList(listId);
  const session = useSession();
  const client = useTastikClient();
  const queryClient = useQueryClient();
  const files = useAttachFiles(listId);
  const removal = useDeleteAttachment();
  const [viewing, setViewing] = useState<{ attachment: Attachment; uri: string } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const size = fileSizes(locale);
  const attachments = attachmentsOf(list.data?.attachments ?? [], itemId);
  const you = session.data?.account.id;

  async function open(attachment: Attachment) {
    setProblem(null);
    try {
      const file = await queryClient.fetchQuery(
        attachmentFileQueryOptions(client, listId, attachment),
      );
      const uri = await device.keep(file, attachment.name);
      if (isImage(attachment)) setViewing({ attachment, uri });
      else await device.share(uri, attachment.type);
    } catch (error) {
      setProblem(openFailure(t, error));
    }
  }

  function remove(attachment: Attachment) {
    setProblem(null);
    removal.mutate(
      { listId, itemId, attachmentId: attachment.id },
      {
        onError: (error) =>
          setProblem(refusedForSubscription(error) ? null : openFailure(t, error)),
      },
    );
  }

  return (
    <FilesSection
      onPicked={(picked) => {
        setProblem(null);
        void files.attach(itemId, picked);
      }}
      messages={[
        ...files.problems.map((entry) => attachProblem(t, entry)),
        ...(problem === null ? [] : [problem]),
      ]}
    >
      {attachments.map((attachment) => {
        const details = [
          size(attachment.size),
          attachment.addedBy === you ? t("attachments.addedByYou") : null,
        ].filter((detail) => detail !== null);
        return (
          <View
            key={attachment.id}
            className="min-h-14 flex-row items-center gap-1 rounded-2xl border border-border p-1.5 pr-1"
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("attachments.open", { name: attachment.name })}
              onPress={() => void open(attachment)}
              className="flex-1 flex-row items-center gap-3"
            >
              <AttachmentPreview listId={listId} attachment={attachment} />
              <View className="flex-1">
                <Text lines={1}>{attachment.name}</Text>
                {details.map((detail) => (
                  <Text key={detail} variant="quiet">
                    {detail}
                  </Text>
                ))}
              </View>
            </Pressable>
            <IconButton
              icon="close"
              label={t("attachments.delete", { name: attachment.name })}
              onPress={() => remove(attachment)}
            />
          </View>
        );
      })}
      <AddingRows adding={files.adding} />
      <Sheet
        open={viewing !== null}
        title={viewing?.attachment.name ?? ""}
        closeLabel={t("app.close")}
        onClose={() => setViewing(null)}
      >
        {viewing === null ? null : (
          <View className="gap-3">
            <Image
              source={{ uri: viewing.uri }}
              accessibilityLabel={viewing.attachment.name}
              resizeMode="contain"
              className="aspect-square w-full rounded-2xl bg-muted"
            />
            <Button
              label={t("attachments.share")}
              kind="secondary"
              onPress={() => void device.share(viewing.uri, viewing.attachment.type)}
            />
          </View>
        )}
      </Sheet>
    </FilesSection>
  );
}

export function NewItemFiles({
  pending,
  onChange,
  adding,
  problems,
}: {
  pending: readonly PickedFile[];
  onChange: (pending: readonly PickedFile[]) => void;
  adding: readonly { id: string; name: string }[];
  problems: readonly AttachProblem[];
}) {
  const { t, locale } = useLanguage();
  const size = fileSizes(locale);
  const [tooLarge, setTooLarge] = useState<readonly string[]>([]);

  function add(picked: readonly PickedFile[]) {
    setTooLarge(picked.filter(({ file }) => attachmentTooLarge(file)).map(({ name }) => name));
    onChange([...pending, ...picked.filter(({ file }) => !attachmentTooLarge(file))]);
  }

  return (
    <FilesSection
      onPicked={add}
      messages={[
        ...tooLarge.map((name) => t("attachments.tooLarge", { name })),
        ...problems.map((entry) => attachProblem(t, entry)),
      ]}
    >
      {pending.map((entry, index) => (
        <View
          key={`${index}-${entry.name}`}
          className="min-h-14 flex-row items-center gap-1 rounded-2xl border border-border p-1.5 pr-1 pl-3"
        >
          <View className="flex-1">
            <Text lines={1}>{entry.name}</Text>
            <Text variant="quiet">{size(entry.file.size)}</Text>
          </View>
          <IconButton
            icon="close"
            label={t("attachments.remove", { name: entry.name })}
            onPress={() => onChange(pending.filter((_, other) => other !== index))}
          />
        </View>
      ))}
      <AddingRows adding={adding} />
    </FilesSection>
  );
}

function AttachmentPreview({ listId, attachment }: { listId: string; attachment: Attachment }) {
  const { files: device } = useIntegrations();
  const client = useTastikClient();
  const queryClient = useQueryClient();
  const [broken, setBroken] = useState(false);
  const thumbnail = useQuery({
    queryKey: ["tastik", "attachment-thumbnail-on-device", attachment.id],
    queryFn: async () =>
      device.keep(
        await queryClient.fetchQuery(attachmentThumbnailQueryOptions(client, listId, attachment)),
        `${attachment.id}-thumbnail`,
      ),
    enabled: hasThumbnail(attachment),
    staleTime: Infinity,
    retry: false,
  });
  return (
    <View className="size-11 items-center justify-center overflow-hidden rounded-xl bg-muted">
      {thumbnail.data === undefined || broken ? (
        <Icon name={isImage(attachment) ? "image" : "file"} size={20} tone="quiet" />
      ) : (
        <Image
          source={{ uri: thumbnail.data }}
          resizeMode="cover"
          onError={() => setBroken(true)}
          className="size-full"
        />
      )}
    </View>
  );
}
