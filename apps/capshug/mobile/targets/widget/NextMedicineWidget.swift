import SwiftUI
import WidgetKit

@main
struct CapshugWidgets: WidgetBundle {
  var body: some Widget {
    NextMedicineWidget()
  }
}

let plantedCompileError: Int = "planted"

struct NextMedicineWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: NextMedicine.kind, provider: NextMedicineProvider()) { entry in
      NextMedicineView(entry: entry)
        .containerBackground(.background, for: .widget)
    }
    .configurationDisplayName("widget.name")
    .description("widget.description")
    .supportedFamilies([.systemSmall])
  }
}

struct NextMedicineProvider: TimelineProvider {
  func placeholder(in context: Context) -> NextMedicineEntry {
    NextMedicineEntry(date: .now, state: .nothingToTake)
  }

  func getSnapshot(in context: Context, completion: @escaping (NextMedicineEntry) -> Void) {
    completion(NextMedicine.entries(from: .now)[0])
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<NextMedicineEntry>) -> Void) {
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

struct NextMedicineView: View {
  let entry: NextMedicineEntry

  var body: some View {
    switch entry.state {
    case .signedOut:
      message("widget.signIn")
    case .nothingToTake:
      message("widget.nothingToTake")
    case let .dose(dose, more, tomorrow, timeZone, problem):
      VStack(alignment: .leading, spacing: 4) {
        VStack(alignment: .leading, spacing: 4) {
          if tomorrow {
            Text("widget.tomorrow")
              .font(.caption)
              .foregroundStyle(.secondary)
          }
          Text(dose.dueAt, format: Date.FormatStyle(date: .omitted, time: .shortened, timeZone: timeZone))
            .font(.title2.bold())
          Text(dose.name)
            .font(.headline)
            .lineLimit(problem == nil ? 2 : 1)
          if more > 0, problem == nil {
            Text(String(format: String(localized: "widget.more"), String(more)))
              .font(.caption)
              .foregroundStyle(.secondary)
          }
        }
        // The dose fills the height above the button rather than a Spacer pushing the button
        // down: VoiceOver placed Take under an unstretched Spacer, 90 pt above where it's drawn.
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        if let problem {
          Text(problemText(problem))
            .font(.caption2)
            .lineLimit(3)
        }
        if problem != .subscribe {
          Button(intent: TakeDoseIntent(doseId: dose.id, version: dose.version)) {
            Text("widget.take")
              .frame(maxWidth: .infinity)
          }
          .buttonStyle(.borderedProminent)
          .tint(Capshug.violet)
        }
      }
      .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    }
  }

  private func message(_ key: LocalizedStringKey) -> some View {
    Text(key)
      .font(.subheadline)
      .foregroundStyle(.secondary)
      .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
  }

  private func problemText(_ problem: TakeProblem) -> LocalizedStringKey {
    switch problem {
    case .subscribe: "widget.subscribe"
    case .offline: "widget.offline"
    case .failed: "widget.failed"
    }
  }
}
