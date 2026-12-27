import { tastik } from "./product.ts";

export {
  TastikApiError,
  TastikContractError,
  TastikOfflineError,
  refusal,
  refusedWith,
  tastik,
  useTastikClient,
} from "./product.ts";
export type { NewAttachment, TastikClient } from "./client.ts";
export {
  attachmentsOf,
  attachmentThumbnailQueryOptions,
  useAttachFiles,
  useAttachmentFile,
  useAttachmentThumbnail,
  useKeptAttachments,
  type AddAttachmentVariables,
  type AttachProblem,
  type AttachProblemCode,
  type FileToAttach,
} from "./features/lists/attachments.ts";
export {
  attachmentBadge,
  attachmentDetails,
  attachmentProblems,
  openFailure,
  type AttachmentBadge,
} from "./features/lists/attachment-words.ts";
export { endsSession, useEditConflict, useIsOffline, type EditConflict } from "@quintal/api/client";
export {
  createTastikQueryClient,
  keepOffline,
  onMutationFailure,
} from "./features/offline/query-client.ts";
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
export { aiFeatures, RecordAiUsed } from "./features/lists/ai-used.ts";
export { useCreateList } from "./features/lists/create-list.ts";
export {
  useDeleteItem,
  useLastDeletedItem,
  type DeleteItemVariables,
} from "./features/lists/delete-item.ts";
export {
  listActionChanges,
  listActions,
  useBulkItems,
  type BulkItemsVariables,
  type ListAction,
} from "./features/lists/bulk-items.ts";
export { useDeleteList, useDeleteOpenList } from "./features/lists/delete-list.ts";
export { listChatWords, useListChat, type ListChatBubble } from "./features/lists/list-chat.ts";
export {
  madeStarterListQueryOptions,
  firstRunOnDevice,
  type FirstRunOnDevice,
} from "./features/onboarding/starter-list.ts";
export type { DraftItem, StarterListDraft } from "./features/onboarding/starter-list-draft.ts";
export { useStarterListEditor } from "./features/onboarding/edit-starter-list.ts";
export { useDuplicateItem, type DuplicateItemVariables } from "./features/lists/duplicate-item.ts";
export {
  copyName,
  useDuplicateList,
  type DuplicateListVariables,
} from "./features/lists/duplicate-list.ts";
export { sortedLists, visibleItems } from "@tastik/contracts";
export { taggedWith, tagSections, type TagSection } from "./features/lists/items.ts";
export { itemCopies } from "./features/lists/item-copies.ts";
export {
  itemChangesFrom,
  itemDraft,
  newItemDraft,
  newItemFrom,
  type ItemDraft,
} from "./features/lists/item-draft.ts";
export {
  listChangesFrom,
  listDraft,
  newListFrom,
  showsTotal,
  type ListDraft,
} from "./features/lists/list-draft.ts";
export { isListWork } from "./features/lists/list-work.ts";
export { placement, type Placement } from "./features/lists/manual-order.ts";
export { listAsMarkdown } from "./features/lists/markdown.ts";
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
export { lastOpenList, listsQueryOptions, listToOpen, useLists } from "./features/lists/lists.ts";
export { useRefreshLists } from "./features/lists/refresh.ts";
export { useMoveItem, type MoveItemVariables } from "./features/lists/move-item.ts";
export { useSelection, type Selection } from "./features/lists/selection.ts";
export {
  useChangeItem,
  useUpdateItem,
  type UpdateItemVariables,
} from "./features/lists/update-item.ts";
export { useUpdateList, type UpdateListVariables } from "./features/lists/update-list.ts";
export {
  searchable,
  searchResultKey,
  searchResultWords,
  useSearch,
} from "./features/lists/search.ts";
export {
  usePreviewItems,
  useSmartAddItems,
  type SmartAddVariables,
} from "./features/lists/smart-add.ts";
export {
  alreadyOrganized,
  organizeProblem,
  organizeRun,
  useLastOrganized,
  useOrganizing,
  useUndoOrganized,
  type Organized,
  type OrganizedRow,
} from "./features/lists/organize.ts";
export { useAcceptInvitation } from "./features/sharing/accept-invitation.ts";
export { useAnsweringInvitation } from "./features/sharing/answering-invitation.ts";
export {
  useCancelInvitation,
  type CancelInvitationVariables,
} from "./features/sharing/cancel-invitation.ts";
export { useInviting } from "./features/sharing/invite.ts";
export { useLeaveList } from "./features/sharing/leave-list.ts";
export { usePendingInvitations } from "./features/sharing/pending-invitations.ts";
export {
  receivedInvitationsQueryOptions,
  useReceivedInvitations,
} from "./features/sharing/received-invitations.ts";
export {
  canRemoveMember,
  useRemoveCollaborator,
  type RemoveCollaboratorVariables,
} from "./features/sharing/remove-collaborator.ts";
export { useStopSharing } from "./features/sharing/stop-sharing.ts";
export { addedByName, listsInView, listViews, type ListView } from "./features/sharing/shown.ts";
export { onListsChange } from "./features/widgets/lists-change.ts";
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
  useFirstRunStepDone,
  useTryList,
  type TryItem,
} from "./features/onboarding/try-list.ts";
export {
  useCanCustomize,
  useFreeListChoice,
  useV4ActiveLists,
  v4ActiveListsQueryOptions,
  v4ListChoices,
  v4Editing,
  v4TooManyItems,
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
  ClientProvider: TastikClientProvider,
  sessionQueryOptions,
  subscriptionQueryOptions,

  useAddSignInMethodLink,
  useChangeName,
  useChangePassword,
  useConfirmTwoFactor,
  useDeleteAccount,
  useNewId,
  useRefreshSubscription,
  useRequestPasswordReset,
  useResendVerification,
  useResetPassword,
  useSession,
  useSetUpTwoFactor,
  useSignedInDevices,
  useSignIn,
  useSignInMethods,

  useSignOut,
  useSignOutDevice,
  useSignOutOtherDevices,
  useSignUp,
  useSocialSignInLink,
  useSubscription,
  useSubscriptionManagement,
  useTurnOffTwoFactor,
  useVerifyTwoFactor,
} = tastik;
