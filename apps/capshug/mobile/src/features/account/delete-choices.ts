import { useManageSubscription } from "../paywall/manage-subscription.ts";

export function useDeleteChoices() {
  const subscription = useManageSubscription();
  return {
    deleteNotice: subscription.renewal,
    deleteAlternative:
      subscription.offerBeforeDeleting && subscription.open
        ? { label: subscription.words.manage, onPress: subscription.open }
        : undefined,
  };
}
