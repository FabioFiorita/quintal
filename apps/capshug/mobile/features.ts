import { locales, translator } from "@capshug/i18n";
import { eventSchemas, screens } from "./src/integrations/analytics/events.ts";
import { errorContextSchema } from "@quintal/integrations/mobile";

export function features() {
  return {
    screens,
    languages: Object.fromEntries(
      locales.map((locale) => {
        const t = translator(locale);
        return [
          locale,
          {
            signIn: {
              title: t("signIn.title"),
              submit: t("signIn.submit"),
              forgot: t("signIn.forgot"),
              signUp: t("signUp.submit"),
            },
            today: {
              title: t("today.title"),
              dueNow: t("today.dueNow"),
              missed: t("today.missed"),
              done: t("today.done"),
              take: t("today.take"),
              skip: t("today.skip"),
              tookAll: t("today.tookAll"),
              tookIt: t("today.tookIt"),
              undo: t("today.undo"),
              takeAnyway: t("today.takeAnyway"),
              useNext: t("today.useNext"),
              offline: t("today.offline"),
            },
            tookIt: { title: t("tookIt.title"), when: t("tookIt.when") },
            medicines: {
              title: t("medicines.title"),
              empty: t("medicines.empty"),
              add: t("medicines.add"),
              edit: t("medicines.edit"),
              treatmentLimit: t("medicines.treatmentLimit"),
              offline: t("medicines.offline"),
              refill: t("medicines.refill"),
              correctStock: t("medicines.correctStock"),
              pause: t("medicines.pause"),
              resume: t("medicines.resume"),
              archive: t("medicines.archive"),
              delete: t("medicines.delete"),
              notCounting: t("medicines.notCounting"),
              ranOut: t("medicines.ranOut"),
            },
            aiAdd: {
              title: t("medicineForm.newTitle"),
              photo: t("aiAdd.photo"),
              takePhoto: t("aiAdd.takePhoto"),
              choosePhoto: t("aiAdd.choosePhoto"),
              sentence: t("aiAdd.sentence"),
              speak: t("aiAdd.speak"),
              stopListening: t("aiAdd.stopListening"),
              continue: t("aiAdd.continue"),
              addManually: t("aiAdd.addManually"),
              check: t("aiAdd.check"),
              confirm: t("aiAdd.confirm"),
              confirmAll: t("aiAdd.confirmAll"),
              addTime: t("picker.addTime"),
              offline: t("aiAdd.offline"),
            },
            addMedicine: {
              title: t("medicineForm.newTitle"),
              save: t("medicineForm.create"),
              injectionUnit: t("medicineForm.injectionUnit"),
              injectionUnits: {
                count: t("medicineForm.injectionUnit.count"),
                iu: t("medicineForm.injectionUnit.iu"),
              },
            },
            editMedicine: {
              title: t("medicineForm.editTitle"),
              save: t("medicineForm.save"),
              delete: t("medicineForm.delete"),
            },
            treatmentLimit: { title: t("courseEnd.title"), save: t("courseEnd.save") },
            pauseUntil: { title: t("pause.title"), save: t("pause.save") },
            refill: { title: t("refill.title"), save: t("refill.save") },
            correctStock: { title: t("correctStock.title"), save: t("correctStock.save") },
            history: {
              title: t("history.title"),
              previousDay: t("history.previousDay"),
              nextDay: t("history.nextDay"),
              today: t("history.today"),
              empty: t("history.empty"),
              offline: t("history.offline"),
              days: t("history.days"),
              reports: t("history.reports"),
            },
            reports: {
              period: t("reports.period"),
              week: t("reports.week"),
              month: t("reports.month"),
              sixMonths: t("reports.sixMonths"),
              year: t("reports.year"),
              medicine: t("reports.medicine"),
              allMedicines: t("reports.allMedicines"),
              share: t("reports.share"),
              empty: t("reports.empty"),
              offline: t("reports.offline"),
            },
            editDose: {
              title: t("editDose.title"),
              save: t("editDose.save"),
              delete: t("editDose.delete"),
            },
            editRefill: {
              title: t("editRefill.title"),
              save: t("editRefill.save"),
              delete: t("editRefill.delete"),
            },
            account: {
              title: t("account.title"),
              signOut: t("account.signOut"),
              signOutEverywhere: t("signOutEverywhere.action"),
              twoStep: t("twoStep.turnOn"),
              deleteAccount: t("deleteAccount.action"),
            },
            archivedMedicines: {
              title: t("archived.title"),
              restore: t("archived.restore"),
              empty: t("archived.empty"),
              offline: t("archived.offline"),
            },
            error: { title: t("app.unexpectedError"), retry: t("app.retry") },
          },
        ];
      }),
    ),
    analytics: Object.fromEntries(
      Object.entries(eventSchemas).map(([event, schema]) => [event, Object.keys(schema.shape)]),
    ),
    errorReports: Object.keys(errorContextSchema.shape),
  };
}
