import {
  capshug,
  importLegacyDataMutationOptions,
  legacyImportReceiptQueryOptions,
  useCapshugClient,
} from "@capshug/client";
import { hasImportedMedicines } from "@capshug/contracts";
import { importScreens } from "@quintal/import/mobile";
import { useIntegrations } from "../../integrations/provider.ts";
import { useLanguage } from "../../ui/index.ts";
import { deviceCurrency } from "../refill/currency.ts";
import { useRememberImportHere } from "../reminders/old-reminders.ts";
import { useAskForReminders } from "../reminders/permission.ts";
import { findOldCapshug } from "./find.ts";

export const {
  ImportScreen,
  ImportSection,
  WelcomeBack,
  useImport: useCapshugImport,
} = importScreens({
  product: capshug,
  useIntegrations,
  useOldApp: () => {
    const { t, locale } = useLanguage();
    const client = useCapshugClient();
    const number = new Intl.NumberFormat(locale);
    return {
      find: (data) =>
        findOldCapshug(data, {
          now: new Date(),
          timeZone: client.timeZone(),
          currency: deviceCurrency(),
          unnamed: t("import.unnamed"),
          newId: client.newId,
        }),
      receipt: legacyImportReceiptQueryOptions(client),
      send: importLegacyDataMutationOptions(client),
      counts: ({ medicines, doses, refills, badges }) => [
        { label: t("import.medicines"), value: medicines },
        { label: t("import.doses"), value: doses },
        ...(refills > 0 ? [{ label: t("import.refills"), value: refills }] : []),
        ...(badges > 0 ? [{ label: t("import.badges"), value: badges }] : []),
      ],
      received: ({ medicinesCount, dosesCount, refillsCount, badgesCount }) => ({
        medicines: medicinesCount,
        doses: dosesCount,
        refills: refillsCount,
        badges: badgesCount,
      }),
      beforeSending: {
        adjusted: (count) =>
          count === 1
            ? t("import.willAdjustOne")
            : t("import.willAdjust", { number: number.format(count) }),
        leftBehind: (count) =>
          count === 1
            ? t("import.willLeaveBehindOne")
            : t("import.willLeaveBehind", { number: number.format(count) }),
      },
      later: {
        title: t("import.waitingTitle"),
        body: t("import.waitingBody"),
        row: t("import.rowWaiting"),
        rowDetail: t("import.rowWaitingDetail"),
        welcomeLead: t("welcomeBack.leadWaiting"),
        accountLead: t("welcomeBack.accountLeadWaiting"),
        olderLater: t("import.olderLater"),
      },
    };
  },
  useAfterSending: () => {
    const rememberImportHere = useRememberImportHere();
    const askForReminders = useAskForReminders();
    return {
      onSent: async (receipt, { olderLater, summary }) => {
        if (!hasImportedMedicines(receipt) || olderLater) return;
        if (summary.missingMedicines === undefined) await rememberImportHere();
      },
      onContinue: ({ medicines }) => void askForReminders(medicines),
    };
  },
});
