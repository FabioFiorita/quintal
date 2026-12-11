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
        .containerBackground(.background, for: .widget)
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
  @Environment(\.widgetFamily) private var family
  let entry: NextMedicineEntry

  var body: some View {
    switch (entry.state, family) {
    case (.signedOut, .accessoryInline):
      Text("widget.signIn")
    case (.nothingToTake, .accessoryInline):
      Text("widget.nothingToTake")
    case (.signedOut, _):
      message("widget.signIn")
    case (.nothingToTake, _):
      message("widget.nothingToTake")
    case let (.doses(open), .accessoryInline):
      Text(verbatim: "\(open.next.dueAt.formatted(time(open.timeZone))) · \(open.next.name)")
    case let (.doses(open), .accessoryRectangular):
      NextDoseRectangular(open: open)
    case let (.doses(open), .systemMedium):
      DoseAgenda(open: open, rows: 3)
    case let (.doses(open), .systemLarge):
      DoseAgenda(open: open, rows: 7)
    case let (.doses(open), .systemExtraLarge):
      DoseAgenda(open: open, rows: 7, columns: 2)
    case let (.doses(open), _):
      NextDoseSmall(open: open)
    }
  }

  private func message(_ key: LocalizedStringKey) -> some View {
    Text(key)
      .font(family == .accessoryRectangular ? .headline : .subheadline)
      .foregroundStyle(.secondary)
      .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
  }
}

private func time(_ timeZone: TimeZone) -> Date.FormatStyle {
  Date.FormatStyle(date: .omitted, time: .shortened, timeZone: timeZone)
}

private func problemText(_ problem: TakeProblem) -> LocalizedStringKey {
  switch problem {
  case .subscribe: "widget.subscribe"
  case .offline: "widget.offline"
  case .failed: "widget.failed"
  }
}

private func moreText(_ more: Int) -> String {
  String(format: String(localized: "widget.more"), String(more))
}

/// The small widget: the next dose, large, with its Take button.
private struct NextDoseSmall: View {
  let open: OpenDoses

  var body: some View {
    let dose = open.next
    let more = open.dueNext.count - 1
    VStack(alignment: .leading, spacing: 4) {
      VStack(alignment: .leading, spacing: 4) {
        if open.isTomorrow(dose) {
          Text("widget.tomorrow")
            .font(.caption)
            .foregroundStyle(.secondary)
        }
        Text(dose.dueAt, format: time(open.timeZone))
          .font(.title2.bold())
        Text(dose.name)
          .font(.headline)
          .lineLimit(open.problem == nil ? 2 : 1)
        if more > 0, open.problem == nil {
          Text(moreText(more))
            .font(.caption)
            .foregroundStyle(.secondary)
        }
      }
      .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
      if let problem = open.problem {
        Text(problemText(problem))
          .font(.caption2)
          .lineLimit(3)
      }
      if open.canTake {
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

/// Medium, large and extra large: the doses still to take, one row each, earliest first. The
/// rows due at the next time carry Take; the later ones are there to look ahead.
private struct DoseAgenda: View {
  let open: OpenDoses
  let rows: Int
  var columns = 1

  var body: some View {
    let shown = Array(open.doses.prefix(rowsPerColumn * columns))
    VStack(alignment: .leading, spacing: 8) {
      if columns == 1 {
        column(shown)
      } else {
        HStack(alignment: .top, spacing: 16) {
          column(Array(shown.prefix(rowsPerColumn)))
          column(Array(shown.dropFirst(rowsPerColumn)))
        }
      }
      if let problem = open.problem {
        Text(problemText(problem))
          .font(.caption)
          .lineLimit(2)
      }
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
  }

  /// Every column keeps room for its full count of rows, so a short list keeps the rows' height.
  private func column(_ doses: [WidgetDose]) -> some View {
    VStack(spacing: 0) {
      ForEach(0..<rowsPerColumn, id: \.self) { index in
        if index < doses.count {
          DoseRow(open: open, dose: doses[index])
            .frame(maxHeight: .infinity)
            .overlay(alignment: .top) {
              if index > 0 { Divider() }
            }
        } else {
          Color.clear.frame(maxHeight: .infinity)
        }
      }
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
  }

  private var rowsPerColumn: Int { open.problem == nil ? rows : rows - 1 }
}

private struct DoseRow: View {
  let open: OpenDoses
  let dose: WidgetDose

  var body: some View {
    let dueNext = dose.dueAt == open.next.dueAt
    HStack(spacing: 10) {
      Text(dose.dueAt, format: time(open.timeZone))
        .font(.subheadline.weight(.semibold).monospacedDigit())
        .foregroundStyle(dueNext ? Capshug.violet : Color.secondary)
        .lineLimit(1)
        .minimumScaleFactor(0.8)
        .frame(width: 64, alignment: .leading)
      VStack(alignment: .leading, spacing: 1) {
        Text(dose.name)
          .font(.subheadline.weight(.semibold))
          .lineLimit(1)
        if open.isTomorrow(dose) {
          Text("widget.tomorrow")
            .font(.caption2)
            .foregroundStyle(.secondary)
        }
      }
      Spacer(minLength: 0)
      if dueNext, open.canTake {
        Button(intent: TakeDoseIntent(doseId: dose.id, version: dose.version)) {
          Text("widget.take")
            .font(.subheadline.weight(.semibold))
        }
        .buttonStyle(.borderedProminent)
        .buttonBorderShape(.capsule)
        .controlSize(.small)
        .tint(Capshug.violet)
      }
    }
  }
}

/// The Lock Screen's rectangle: monochrome behind the system's tint, so text only and no button.
private struct NextDoseRectangular: View {
  let open: OpenDoses

  var body: some View {
    let dose = open.next
    let more = open.dueNext.count - 1
    VStack(alignment: .leading, spacing: 0) {
      HStack(spacing: 4) {
        Text(dose.dueAt, format: time(open.timeZone))
          .font(.headline)
          .widgetAccentable()
        if open.isTomorrow(dose) {
          Text("widget.tomorrow")
            .font(.caption)
            .foregroundStyle(.secondary)
        }
      }
      Text(dose.name)
        .font(.body.weight(.semibold))
        .lineLimit(1)
      if more > 0 {
        Text(moreText(more))
          .font(.caption)
          .foregroundStyle(.secondary)
          .lineLimit(1)
      }
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
  }
}
