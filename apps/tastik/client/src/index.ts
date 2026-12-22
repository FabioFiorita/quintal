import { account } from "./features/account/session.ts";

export { aiChoices } from "./features/account/ai-choice.ts";
export type { NewAttachment, TastikClient } from "./client.ts";
export {
  attachmentBadge,
  attachmentFileQueryOptions,
  attachmentsOf,
  attachmentThumbnailQueryOptions,
  useAttachFiles,
  useAttachmentFile,
  useAttachmentThumbnail,
  useDeleteAttachment,
  type AddAttachmentVariables,
  type AttachProblem,
  type AttachProblemCode,
  type FileToAttach,
  type AttachmentBadge,
  type DeleteAttachmentVariables,
} from "./features/lists/attachments.ts";
export { endsSession, TastikApiError, TastikContractError, TastikOfflineError } from "./errors.ts";
export {
  onMutationFailure,
  createTastikQueryClient,
  type TastikQueryClientOptions,
} from "./features/offline/query-client.ts";
export { keepOffline, type OfflineStorage } from "./features/offline/persist.ts";
export { useEditConflict, useIsOffline } from "@quintal/api/client";
export { createTastikClient } from "./features/lists/adapters/http.ts";
export type { FileTransport } from "./features/lists/adapters/file-transport.ts";
export {
  onUnseenRemovalFailure,
  useItemChangeFailure,
  useListChangeFailure,
} from "./features/lists/change-failure.ts";
export {
  useCreateItem,
  useQuickAdd,
  type CreateItemVariables,
} from "./features/lists/create-item.ts";
export { typedItems, typedText, worthOrganizing } from "./features/lists/typed-items.ts";
export { useCreateList } from "./features/lists/create-list.ts";
export { useDeleteItem, type DeleteItemVariables } from "./features/lists/delete-item.ts";
export { useBulkItems, type BulkItemsVariables } from "./features/lists/bulk-items.ts";
export { useDeleteList, useDeleteOpenList } from "./features/lists/delete-list.ts";
export { useListChat, type ListChatTurn } from "./features/lists/list-chat.ts";
export {
  madeStarterListQueryOptions,
  starterListOnDevice,
  type StarterListOnDevice,
} from "./features/onboarding/starter-list.ts";
export type { DraftItem, StarterListDraft } from "./features/onboarding/starter-list-draft.ts";
export {
  useStarterListEditing,
  useStartingStarterList,
} from "./features/onboarding/edit-starter-list.ts";
export { useDuplicateItem, type DuplicateItemVariables } from "./features/lists/duplicate-item.ts";
export { useDuplicateList, type DuplicateListVariables } from "./features/lists/duplicate-list.ts";
export { sortedLists, visibleItems } from "@tastik/contracts";
export { taggedWith, tagSections, type TagSection } from "./features/lists/items.ts";
export { isListWork } from "./features/lists/list-work.ts";
export { placement, type Placement } from "./features/lists/manual-order.ts";
export { listAsMarkdown, type MarkdownWording } from "./features/lists/markdown.ts";
export {
  useCreateTag,
  useDeleteTag,
  useRenameTag,
  type CreateTagVariables,
  type DeleteTagVariables,
  type RenameTagVariables,
} from "./features/lists/tags.ts";
export {
  useUpdateListPreferences,
  type UpdateListPreferencesVariables,
} from "./features/lists/list-preferences.ts";
export {
  preferencesQueryOptions,
  updatePreferencesMutationOptions,
  usePreferences,
  useUpdatePreferences,
} from "./features/lists/preferences.ts";
export { hideCachedList } from "./features/lists/keys.ts";
export { isListGone, listQueryOptions, onListGone, useList } from "./features/lists/list.ts";
export { listsQueryOptions, useLists } from "./features/lists/lists.ts";
export { useRefreshLists } from "./features/lists/refresh.ts";
export { useMoveItem, type MoveItemVariables } from "./features/lists/move-item.ts";
export { useUpdateItem, type UpdateItemVariables } from "./features/lists/update-item.ts";
export {
  listEdits,
  useUpdateList,
  type UpdateListVariables,
} from "./features/lists/update-list.ts";
export { searchable, useSearch } from "./features/lists/search.ts";
export {
  usePreviewItems,
  useSmartAddItems,
  type SmartAddVariables,
} from "./features/lists/smart-add.ts";
export {
  organizeRun,
  useLastOrganized,
  useOrganizing,
  useUndoOrganized,
  type Organized,
  type OrganizedChange,
} from "./features/lists/organize.ts";
export { useAcceptInvitation } from "./features/sharing/accept-invitation.ts";
export {
  useCancelInvitation,
  type CancelInvitationVariables,
} from "./features/sharing/cancel-invitation.ts";
export { useDeclineInvitation } from "./features/sharing/decline-invitation.ts";
export { useInvite, type InviteVariables } from "./features/sharing/invite.ts";
export { useLeaveList } from "./features/sharing/leave-list.ts";
export { usePendingInvitations } from "./features/sharing/pending-invitations.ts";
export {
  receivedInvitationsQueryOptions,
  useReceivedInvitations,
} from "./features/sharing/received-invitations.ts";
export {
  useRemoveCollaborator,
  type RemoveCollaboratorVariables,
} from "./features/sharing/remove-collaborator.ts";
export { useStopSharing } from "./features/sharing/stop-sharing.ts";
export { addedByName, listsInView, listViews, type ListView } from "./features/sharing/shown.ts";
export { onListsChange } from "./features/widgets/lists-change.ts";
export { TastikClientProvider, useNewId, useTastikClient } from "./provider.ts";
export { purchasesUserId, type PurchasesUserId } from "@quintal/subscriptions/client";
export { usePaywallList } from "./features/subscription/paywall-list.ts";
export {
  opensOnOnboarding,
  opensOnPaywall,
  type AccountAtEntry,
} from "./features/subscription/entry.ts";
export { onboardingCopy, starterListWords } from "./features/onboarding/copy.ts";
export {
  answerIcons,
  firstListName,
  hasAnswerIcon,
  isStarterList,
  settingUpBeat,
  starterList,
  starterLists,
  tastikOnboarding,
  type SharedWith,
  type StarterList,
  type StarterListName,
  type TastikOnboarding,
  type TastikOnboardingAnswers,
} from "./features/onboarding/flow.ts";
export {
  startingItems,
  TryListProvider,
  useTriedLists,
  useTryList,
  type TryItem,
} from "./features/onboarding/try-list.ts";
export {
  subscriptionQueryOptions,
  useRefreshSubscription,
  useSubscription,
  useSubscriptionManagement,
} from "./features/subscription/subscription.ts";
export {
  useV4ActiveLists,
  useSetV4ActiveLists,
  v4ActiveListsQueryOptions,
  v4ListChoices,
  v4Editing,
  v4ItemCount,
} from "./features/imports/active-lists.ts";
export { importV4DataMutationOptions } from "./features/imports/import-v4-data.ts";
export { v4ImportReceiptQueryOptions } from "./features/imports/v4-import-receipt.ts";
export {
  useApproveOAuthConsent,
  type ApproveOAuthConsentVariables,
} from "./features/assistants/approve-oauth-consent.ts";
export { useConnectedAssistants } from "./features/assistants/connected-assistants.ts";
export { useDenyOAuthConsent } from "./features/assistants/deny-oauth-consent.ts";
export { useDisconnectAssistant } from "./features/assistants/disconnect-assistant.ts";
export { useOAuthConsent } from "./features/assistants/oauth-consent.ts";

export const {
  sessionQueryOptions,
  useAddSignInMethod,
  useAddSignInMethodLink,
  useChangeName,
  useChangePassword,
  useConfirmTwoFactor,
  useDeleteAccount,
  useRequestPasswordReset,
  useResendVerification,
  useResetPassword,
  useSession,
  useSetUpTwoFactor,
  useSignIn,
  useSignInMethods,
  useSignInWithIdToken,
  useSignOut,
  useSignOutDevice,
  useSignOutOtherDevices,
  useSignUp,
  useSignedInDevices,
  useSocialSignInLink,
  useTurnOffTwoFactor,
  useVerifyTwoFactor,
} = account;
