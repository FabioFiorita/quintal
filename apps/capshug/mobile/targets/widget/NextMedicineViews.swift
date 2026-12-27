import QuintalAppleKit
import SwiftUI
import WidgetKit

struct NextMedicineView: View {
  @Environment(\.widgetFamily) private var family
  let entry: NextMedicineEntry

  var body: some View {
    switch (entry.state, family) {
    case (.signedOut, _):
      CapshugMessage(key: "widget.signIn", symbol: "pill.fill")
    case (.nothingToTake, _):
      CapshugMessage(key: "widget.nothingToTake", symbol: "checkmark")
    case let (.doses(open), .accessoryInline):
      Text(verbatim: inlineText(open))
    case let (.doses(open), .accessoryRectangular):
      NextDoseRectangular(open: open)
    case let (.doses(open), .systemMedium) where open.doses.count > 1:
      DoseAgenda(open: open, rows: min(open.doses.count, 3))
    case let (.doses(open), .systemLarge):
      DoseAgenda(open: open, rows: 7)
    case let (.doses(open), .systemExtraLarge):
      DoseAgenda(open: open, rows: 7, columns: 2)
    case let (.doses(open), _):
      NextDoseCard(open: open)
    }
  }
}

private func inlineText(_ open: OpenDoses) -> String {
  [open.next.dueAt.formatted(shortTime(open.timeZone)), open.next.person, open.next.name]
    .compactMap { $0 }
    .joined(separator: " · ")
}

/// "Tomorrow, Mãe", whichever of the two apply. The day comes first so a long name can't cut it.
private func detailText(_ dose: WidgetDose, in open: OpenDoses) -> String? {
  let details = [open.isTomorrow(dose) ? String(localized: "widget.tomorrow") : nil, dose.person]
    .compactMap { $0 }
  return details.isEmpty ? nil : details.joined(separator: ", ")
}

private func moreText(_ more: Int) -> String {
  words("widget.more", [String(more)])
}

/// The small widget, and the medium one with a single dose left: the next dose with its Take button.
private struct NextDoseCard: View {
  let open: OpenDoses

  var body: some View {
    let more = open.dueNext.count - 1
    let details = [open.next.person, more > 0 ? moreText(more) : nil].compactMap { $0 }
    MedicineCard(name: open.next.name, form: open.form(of: open.next), open: open) {
      if !details.isEmpty {
        Text(verbatim: details.joined(separator: " · "))
          .font(.caption)
          .foregroundStyle(Capshug.muted)
          .lineLimit(1)
      }
    }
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
        ProblemText(problem: problem)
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

  private var rowsPerColumn: Int { open.problem == nil ? rows : max(rows - 1, 1) }
}

private struct DoseRow: View {
  let open: OpenDoses
  let dose: WidgetDose

  var body: some View {
    let dueNext = dose.dueAt == open.next.dueAt
    let ready = dueNext && open.canTake(dose)
    HStack(spacing: 10) {
      Badge(symbol: formSymbol(open.form(of: dose)), ready: ready, size: 30)
      VStack(alignment: .leading, spacing: 1) {
        Text(dose.name)
          .font(.subheadline.weight(.semibold))
          .foregroundStyle(Capshug.foreground)
        if let detail = detailText(dose, in: open) {
          Text(verbatim: detail)
            .font(.caption2)
            .foregroundStyle(Capshug.muted)
        }
      }
      .lineLimit(1)
      Spacer(minLength: 0)
      Text(dose.dueAt, format: shortTime(open.timeZone))
        .font(.subheadline.weight(.semibold).monospacedDigit())
        .foregroundStyle(dueNext ? Capshug.selected : Capshug.muted)
        .lineLimit(1)
        .layoutPriority(1)
      if ready {
        TakeButton(dose: dose, wide: false)
          .fixedSize()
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
        Text(dose.dueAt, format: shortTime(open.timeZone))
          .font(.headline)
          .widgetAccentable()
        if let detail = detailText(dose, in: open) {
          Text(verbatim: detail)
            .lineLimit(1)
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
