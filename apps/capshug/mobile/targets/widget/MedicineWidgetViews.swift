import QuintalAppleKit
import SwiftUI
import WidgetKit

struct MedicineView: View {
  @Environment(\.widgetFamily) private var family
  let entry: MedicineEntry

  var body: some View {
    switch entry.state {
    case .signedOut:
      CapshugMessage(key: "widget.signIn", symbol: "pill.fill")
    case .choose:
      CapshugMessage(key: "widget.chooseMedicine", symbol: "hand.tap.fill")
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
      default:
        MedicineCard(
          name: medicine.name, form: medicine.form, open: open, paused: medicine.paused
        ) {
          PersonName(medicine: medicine)
          StockLines(medicine: medicine, lines: medicine.person == nil ? 2 : 1)
        }
      }
    }
  }
}

/// "Mãe · Losartana" where there is one line, with the person first so a long name can't hide them.
private func titleText(_ medicine: WidgetMedicine) -> String {
  [medicine.person, medicine.name].compactMap { $0 }.joined(separator: " · ")
}

/// Who takes it, under the medicine's name; nothing for the account holder.
private struct PersonName: View {
  let medicine: WidgetMedicine

  var body: some View {
    if let person = medicine.person {
      Text(verbatim: person)
        .font(.caption)
        .foregroundStyle(Capshug.muted)
        .lineLimit(1)
    }
  }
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
      .foregroundStyle(medicine.runningLow ? Capshug.runningLow : Capshug.muted)
      .lineLimit(1)
      .minimumScaleFactor(0.8)
  }

  /// "30 pills left": the amount with what it's counted in, or only the amount from an older snapshot.
  private func leftText(_ stock: Double) -> String {
    let amount = max(stock, 0)
    guard let unit = medicine.stockUnit, stockUnits.contains(unit) else {
      return words("widget.left", [amount.formatted()])
    }
    let portuguese = Bundle.main.preferredLocalizations.first?.hasPrefix("pt") == true
    let one = portuguese ? amount < 2 : amount == 1
    return words(
      "widget.amountLeft", [amount.formatted(), words("widget.unit.\(unit)\(one ? "One" : "")")])
  }

  private func runsOutText(_ runsOut: RunsOut) -> String {
    switch runsOut {
    case .ranOut: String(localized: "widget.ranOut")
    case .today: String(localized: "widget.runsOutToday")
    case .tomorrow: String(localized: "widget.runsOutTomorrow")
    case let .inDays(days): words("widget.runsOutInDays", [String(days)])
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
