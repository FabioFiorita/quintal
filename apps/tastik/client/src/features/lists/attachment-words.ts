import { requiresSubscription } from "@quintal/subscriptions/client";
import { isImage, type Attachment } from "@tastik/contracts";
import { fileSizes, type Locale, type Translate } from "@tastik/i18n";
import { TastikOfflineError } from "../../product.ts";
import { attachmentsOf, type AttachProblem } from "./attachments.ts";

export interface AttachmentBadge {
  readonly count: number;
  readonly image: boolean;
  readonly label: string;
}

export function attachmentBadge(
  t: Translate,
  attachments: readonly Attachment[],
  itemId: string,
): AttachmentBadge | undefined {
  const own = attachmentsOf(attachments, itemId);
  if (own.length === 0) return undefined;
  const image = own.some(isImage);
  const label = t(image ? "attachments.badgeWithImage" : "attachments.badge", {
    files: own.length,
  });
  return { count: own.length, image, label };
}

export function attachmentDetails(
  t: Translate,
  locale: Locale,
  { size, addedBy }: Attachment,
  you: string | undefined,
): string[] {
  const written = fileSizes(locale)(size);
  return addedBy === you ? [written, t("attachments.addedByYou")] : [written];
}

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

export function openFailure(t: Translate, error: unknown) {
  return error instanceof TastikOfflineError
    ? t("offline.needsConnection")
    : t("attachments.openFailed");
}

export function attachmentProblems(
  t: Translate,
  problems: readonly AttachProblem[],
  failure: unknown,
): string[] {
  const added = problems.map((problem) => attachProblem(t, problem));
  return failure === null || requiresSubscription(failure)
    ? added
    : [...added, openFailure(t, failure)];
}
