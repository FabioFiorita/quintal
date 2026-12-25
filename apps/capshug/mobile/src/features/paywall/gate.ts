import {
  legacyImportReceiptQueryOptions,
  medicinesQueryOptions,
  useCapshugClient,
  subscriptionQueryOptions,
} from "@capshug/client";
import { basicMedicineLimit, hasBasicTracking, hasImportedMedicines } from "@capshug/contracts";
import { openPaywall } from "@quintal/subscriptions/mobile";
import { useQuery } from "@tanstack/react-query";
import { firstAnswerPending } from "../../ui/index.ts";

function allow(allowed: boolean) {
  return function whenAllowed<Args extends unknown[]>(action: (...args: Args) => unknown) {
    return (...args: Args) => {
      if (allowed) action(...args);
      else openPaywall();
    };
  };
}

export function useAccessQueries(enabled: boolean) {
  const client = useCapshugClient();
  const subscription = useQuery({ ...subscriptionQueryOptions(client), enabled });
  const lapsed = enabled && subscription.data?.active === false;
  const receipt = useQuery({ ...legacyImportReceiptQueryOptions(client), enabled: lapsed });
  const medicines = useQuery({ ...medicinesQueryOptions(client), enabled: lapsed });
  return {
    subscription: subscription.data,
    lapsed,
    receipt,
    retry: lapsed && receipt.isLoadingError ? () => void receipt.refetch() : undefined,
    medicines: medicines.data,
    imported: lapsed && hasImportedMedicines(receipt.data),
    checking: lapsed
      ? firstAnswerPending(medicines) || firstAnswerPending(receipt)
      : firstAnswerPending(subscription),
  };
}

export function useTrackingAccess() {
  const { subscription, lapsed, imported, medicines, receipt, retry } = useAccessQueries(true);
  const count = medicines?.filter((medicine) => medicine.status !== "archived").length;
  const basic = imported && count !== undefined && hasBasicTracking(receipt.data, count);
  return {
    basic,
    retry,
    imported,
    overLimit: imported && count !== undefined && count > basicMedicineLimit,
    readOnly: lapsed && !basic,
    track: allow(!lapsed || basic),
    add: allow(!lapsed || (basic && count < basicMedicineLimit)),
    archive: allow(!lapsed || imported),
    paid: allow(!lapsed),
    generate: allow(!imported),
    canWriteSummary:
      subscription?.active === true || (lapsed && receipt.data !== undefined && !imported),
  };
}
