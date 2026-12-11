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
        .containerBackground(.background, for: .widget)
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
    guard let saved = NextMedicine.saved() else {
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

struct MedicineView: View {
  @Environment(\.widgetFamily) private var family
  let entry: MedicineEntry

  var body: some View {
    switch entry.state {
    case .signedOut:
      message("widget.signIn")
    case .choose:
      message("widget.chooseMedicine")
    case let .medicine(medicine, state):
      let open: OpenDoses? = if case let .doses(open) = state { open } else { nil }
      switch family {
      case .accessoryInline:
        if let open {
          Text(verbatim: "\(medicine.name) · \(open.next.dueAt.formatted(shortTime(open.timeZone)))")
        } else {
          Text(verbatim: medicine.name)
        }
      case .accessoryRectangular:
        MedicineRectangular(medicine: medicine, open: open)
      case .systemMedium:
        MedicineMedium(medicine: medicine, open: open)
      default:
        MedicineSmall(medicine: medicine, open: open)
      }
    }
  }

  @ViewBuilder
  private func message(_ key: LocalizedStringKey) -> some View {
    if family == .accessoryInline {
      Text(key)
    } else {
      Text(key)
        .font(family == .accessoryRectangular ? .headline : .subheadline)
        .foregroundStyle(.secondary)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    }
  }
}

private func shortTime(_ timeZone: TimeZone) -> Date.FormatStyle {
  Date.FormatStyle(date: .omitted, time: .shortened, timeZone: timeZone)
}

/// What the widget says about a medicine's stock: what's left, then when it runs out once it runs
/// low. Nothing when the medicine isn't counted.
private struct StockLines: View {
  let medicine: WidgetMedicine
  var lines = 2

  var body: some View {
    if medicine.runsOut == .ranOut {
      line(String(localized: "widget.ranOut"))
    } else if medicine.runningLow, lines == 1, let runsOut = medicine.runsOut {
      line(runsOutText(runsOut))
    } else if let stock = medicine.stock {
      line(String(format: String(localized: "widget.left"), stock.formatted()))
      if medicine.runningLow, let runsOut = medicine.runsOut {
        line(runsOutText(runsOut))
      }
    }
  }

  private func line(_ text: String) -> some View {
    Text(verbatim: text)
      .font(.caption.weight(medicine.runningLow ? .semibold : .regular))
      .foregroundStyle(medicine.runningLow ? Capshug.runningLow : Color.secondary)
      .lineLimit(1)
      .minimumScaleFactor(0.8)
  }

  private func runsOutText(_ runsOut: RunsOut) -> String {
    switch runsOut {
    case .ranOut: String(localized: "widget.ranOut")
    case .today: String(localized: "widget.runsOutToday")
    case .tomorrow: String(localized: "widget.runsOutTomorrow")
    case let .inDays(days):
      String(format: String(localized: "widget.runsOutInDays"), String(days))
    }
  }
}

/// The next dose's time, "Tomorrow" above it when it is, or why there is none.
private struct NextDoseTime: View {
  let medicine: WidgetMedicine
  let open: OpenDoses?
  var font: Font = .title2.bold()

  var body: some View {
    if let open {
      VStack(alignment: .leading, spacing: 0) {
        if open.isTomorrow(open.next) {
          Text("widget.tomorrow")
            .font(.caption)
            .foregroundStyle(.secondary)
        }
        Text(open.next.dueAt, format: shortTime(open.timeZone))
          .font(font)
      }
    } else {
      Text(medicine.paused ? "widget.paused" : "widget.nothingToTake")
        .font(.subheadline)
        .foregroundStyle(.secondary)
    }
  }
}

/// Take for the medicine's next dose, or the reason Take can't be offered.
private struct TakeNext: View {
  let open: OpenDoses?

  var body: some View {
    if let open {
      VStack(alignment: .leading, spacing: 4) {
        if let problem = open.problem {
          Text(problemKey(problem))
            .font(.caption2)
            .lineLimit(3)
        }
        if open.canTake {
          Button(intent: TakeDoseIntent(doseId: open.next.id, version: open.next.version)) {
            Text("widget.take")
              .frame(maxWidth: .infinity)
          }
          .buttonStyle(.borderedProminent)
          .tint(Capshug.violet)
        }
      }
    }
  }

  private func problemKey(_ problem: TakeProblem) -> LocalizedStringKey {
    switch problem {
    case .subscribe: "widget.subscribe"
    case .offline: "widget.offline"
    case .failed: "widget.failed"
    }
  }
}

private struct MedicineSmall: View {
  let medicine: WidgetMedicine
  let open: OpenDoses?

  var body: some View {
    VStack(alignment: .leading, spacing: 4) {
      VStack(alignment: .leading, spacing: 2) {
        Text(medicine.name)
          .font(.headline)
          .lineLimit(open?.problem == nil ? 2 : 1)
        NextDoseTime(medicine: medicine, open: open)
        StockLines(medicine: medicine)
      }
      .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
      TakeNext(open: open)
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
  }
}

private struct MedicineMedium: View {
  let medicine: WidgetMedicine
  let open: OpenDoses?

  var body: some View {
    HStack(alignment: .top, spacing: 16) {
      VStack(alignment: .leading, spacing: 4) {
        Text(medicine.name)
          .font(.headline)
          .lineLimit(3)
        StockLines(medicine: medicine)
      }
      .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
      VStack(alignment: .leading, spacing: 4) {
        NextDoseTime(medicine: medicine, open: open, font: .title.bold())
          .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        TakeNext(open: open)
      }
      .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    }
  }
}

/// The Lock Screen's rectangle: the medicine, its next dose and its stock, as text only.
private struct MedicineRectangular: View {
  let medicine: WidgetMedicine
  let open: OpenDoses?

  var body: some View {
    VStack(alignment: .leading, spacing: 0) {
      Text(medicine.name)
        .font(.headline)
        .lineLimit(1)
        .widgetAccentable()
      if let open {
        HStack(spacing: 4) {
          if open.isTomorrow(open.next) {
            Text("widget.tomorrow")
          }
          Text(open.next.dueAt, format: shortTime(open.timeZone))
        }
        .font(.body.weight(.semibold))
        .lineLimit(1)
      } else {
        Text(medicine.paused ? "widget.paused" : "widget.nothingToTake")
          .lineLimit(1)
      }
      StockLines(medicine: medicine, lines: 1)
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
  }
}
