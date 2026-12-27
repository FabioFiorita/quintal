import SwiftUI
import WidgetKit

@main
struct CapshugWidgets: WidgetBundle {
  var body: some Widget {
    NextMedicineWidget()
    MedicineWidget()
  }
}

struct NextMedicineWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: NextMedicine.kind, provider: NextMedicineProvider()) { entry in
      NextMedicineView(entry: entry)
        .containerBackground(for: .widget) { WidgetSurface() }
    }
    .configurationDisplayName("widget.name")
    .description("widget.description")
    .supportedFamilies([
      .systemSmall, .systemMedium, .systemLarge, .systemExtraLarge,
      .accessoryInline, .accessoryRectangular,
    ])
  }
}

struct NextMedicineProvider: TimelineProvider {
  func placeholder(in context: Context) -> NextMedicineEntry {
    NextMedicineEntry(date: .now, state: .nothingToTake)
  }

  func getSnapshot(in context: Context, completion: @escaping @Sendable (NextMedicineEntry) -> Void) {
    completion(NextMedicine.entries(from: .now)[0])
  }

  func getTimeline(in context: Context, completion: @escaping @Sendable (Timeline<NextMedicineEntry>) -> Void) {
    Task {
      let now = Date.now
      await NextMedicine.refreshIfOld(now: now)
      completion(
        Timeline(
          entries: NextMedicine.entries(from: now),
          policy: .after(now.addingTimeInterval(60 * 60))))
    }
  }
}
