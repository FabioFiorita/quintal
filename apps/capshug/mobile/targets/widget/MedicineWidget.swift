import AppIntents
import SwiftUI
import WidgetKit

/// The widget's setting: which medicine it follows.
struct ChooseMedicineIntent: WidgetConfigurationIntent {
  static let title: LocalizedStringResource = "widget.medicineName"
  static let description = IntentDescription("widget.medicineDescription")
  static let isDiscoverable = false

  @Parameter(title: "widget.medicine")
  var medicine: MedicineEntity?

  init() {}
}

struct MedicineEntry: TimelineEntry {
  enum State {
    case signedOut
    case choose
    case medicine(WidgetMedicine, NextMedicineEntry.State)
  }

  let date: Date
  let state: State
}

struct MedicineWidget: Widget {
  /// The old app's chosen-medication widget's kind, so one already on a Home Screen stays there.
  static let kind = "ItsMedTimeSelectedMedication"

  var body: some WidgetConfiguration {
    AppIntentConfiguration(
      kind: Self.kind, intent: ChooseMedicineIntent.self, provider: MedicineProvider()
    ) { entry in
      MedicineView(entry: entry)
        .containerBackground(for: .widget) { WidgetSurface() }
    }
    .configurationDisplayName("widget.medicineName")
    .description("widget.medicineDescription")
    .supportedFamilies([.systemSmall, .systemMedium, .accessoryInline, .accessoryRectangular])
  }
}

struct MedicineProvider: AppIntentTimelineProvider {
  func placeholder(in context: Context) -> MedicineEntry {
    MedicineEntry(date: .now, state: .choose)
  }

  func snapshot(for configuration: ChooseMedicineIntent, in context: Context) async -> MedicineEntry {
    entries(for: configuration, from: .now)[0]
  }

  func timeline(for configuration: ChooseMedicineIntent, in context: Context) async -> Timeline<
    MedicineEntry
  > {
    let now = Date.now
    await NextMedicine.refreshIfOld(now: now)
    return Timeline(
      entries: entries(for: configuration, from: now),
      policy: .after(now.addingTimeInterval(60 * 60)))
  }

  private func entries(for configuration: ChooseMedicineIntent, from now: Date) -> [MedicineEntry] {
    guard let saved = NextMedicine.store.saved() else {
      return [MedicineEntry(date: now, state: .signedOut)]
    }
    guard let id = configuration.medicine?.id,
      let medicine = saved.snapshot.medicines?.first(where: { $0.id == id })
    else {
      return [MedicineEntry(date: now, state: .choose)]
    }
    return NextMedicine.entries(from: now, only: id).map { entry in
      MedicineEntry(date: entry.date, state: .medicine(medicine, entry.state))
    }
  }
}
