import SwiftUI
import WidgetKit

func shortTime(_ timeZone: TimeZone) -> Date.FormatStyle {
  Date.FormatStyle(date: .omitted, time: .shortened, timeZone: timeZone)
}

/// Why Take didn't work or can't be offered.
struct ProblemText: View {
  let problem: TakeProblem

  var body: some View {
    Text(key)
      .font(.caption2)
      .foregroundStyle(Capshug.muted)
      .lineLimit(3)
      .minimumScaleFactor(0.8)
  }

  private var key: LocalizedStringKey {
    switch problem {
    case .subscribe: "widget.subscribe"
    case .offline: "widget.offline"
    case .failed: "widget.failed"
    }
  }
}

struct TakeButton: View {
  let dose: WidgetDose
  /// As wide as its place, or only as wide as its word at the end of a row.
  var wide = true

  var body: some View {
    Button(intent: TakeDoseIntent(doseId: dose.id, version: dose.version)) {
      Text("widget.take")
        .font(.subheadline.weight(.semibold))
        .frame(maxWidth: wide ? .infinity : nil)
    }
    .buttonStyle(.borderedProminent)
    .buttonBorderShape(.capsule)
    .controlSize(.small)
    .tint(Capshug.violet)
  }
}
