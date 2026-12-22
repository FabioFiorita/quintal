import QuintalAppleKit
import SwiftUI
import WidgetKit

struct MedicineView: View {
  @Environment(\.widgetFamily) private var family
  let entry: MedicineEntry

  var body: some View {
    switch entry.state {
    case .signedOut:
      WidgetMessage("widget.signIn")
    case .choose:
      WidgetMessage("widget.chooseMedicine")
    case let .medicine(medicine, state):
      let open: OpenDoses? = if case let .doses(open) = state { open } else { nil }
      switch family {
      case .accessoryInline:
        if let open {
          Text(verbatim: "\(titleText(medicine)) · \(open.next.dueAt.formatted(shortTime(open.timeZone)))")
        } else {
          Text(verbatim: titleText(medicine))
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
}

/// "Mãe · Losartana" where there is one line, with the person first so a long name can't hide them.
private func titleText(_ medicine: WidgetMedicine) -> String {
  [medicine.person, medicine.name].compactMap { $0 }.joined(separator: " · ")
}

/// Who takes it, above the medicine's name; nothing for the account holder.
private struct PersonName: View {
  let medicine: WidgetMedicine

  var body: some View {
    if let person = medicine.person {
      Text(verbatim: person)
        .font(.caption)
        .foregroundStyle(.secondary)
        .lineLimit(1)
    }
  }
}

private func shortTime(_ timeZone: TimeZone) -> Date.FormatStyle {
  Date.FormatStyle(date: .omitted, time: .shortened, timeZone: timeZone)
}

/// stockUnits in the contracts: each has a widget.unit wording.
private let stockUnits: Set<String> = [
  "capsule", "pill", "injection", "patch", "suppository", "unit", "ml", "g", "puff", "drop", "spray",
  "iu",
]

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
      line(leftText(stock))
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

  /// "30 pills left": the amount with what it's counted in, or only the amount from an older snapshot.
  private func leftText(_ stock: Double) -> String {
    let amount = max(stock, 0)
    guard let unit = medicine.stockUnit, stockUnits.contains(unit) else {
      return String(format: String(localized: "widget.left"), amount.formatted())
    }
    let portuguese = Bundle.main.preferredLocalizations.first?.hasPrefix("pt") == true
    let one = portuguese ? amount < 2 : amount == 1
    let word = Bundle.main.localizedString(
      forKey: "widget.unit.\(unit)\(one ? "One" : "")", value: nil, table: nil)
    return String(format: String(localized: "widget.amountLeft"), amount.formatted(), word)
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
        if open.canTake(open.next) {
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
        PersonName(medicine: medicine)
        Text(medicine.name)
          .font(.headline)
          .lineLimit(open?.problem == nil && medicine.person == nil ? 2 : 1)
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
        PersonName(medicine: medicine)
        Text(medicine.name)
          .font(.headline)
          .lineLimit(medicine.person == nil ? 3 : 2)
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
      Text(verbatim: titleText(medicine))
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
