#if DEBUG
import SwiftUI
import WidgetKit

private enum Sample {
  static let medicine = WidgetMedicine(
    id: "a", name: "Losartana", person: "Mãe", form: "pill", paused: false, asNeeded: false, stock: 12, stockUnit: "pill",
    runningLow: false, runsOut: .inDays(12))
  static let now = Date.now
  static let open = OpenDoses(
    doses: [
      WidgetDose(
        id: "dose", version: 1, medicineId: medicine.id, name: medicine.name,
        person: medicine.person, localDue: "08:00", dueAt: now.addingTimeInterval(600), missedAt: nil,
        takeFrom: now.addingTimeInterval(-1200), takeUntil: nil)
    ],
    medicines: [medicine], calendar: .current, date: now,
    problem: nil, problemDoseId: nil)
}

#Preview(as: .systemMedium) {
  NextMedicineWidget()
} timeline: {
  NextMedicineEntry(date: Sample.now, state: .doses(Sample.open))
  NextMedicineEntry(date: Sample.now, state: .nothingToTake)
  NextMedicineEntry(date: Sample.now, state: .signedOut)
}

#Preview(as: .systemSmall) {
  MedicineWidget()
} timeline: {
  MedicineEntry(date: Sample.now, state: .medicine(Sample.medicine, .doses(Sample.open)))
  MedicineEntry(date: Sample.now, state: .medicine(Sample.medicine, .nothingToTake))
  MedicineEntry(date: Sample.now, state: .choose)
  MedicineEntry(date: Sample.now, state: .signedOut)
}
#endif
