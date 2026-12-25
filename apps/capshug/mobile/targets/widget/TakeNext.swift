import SwiftUI
import WidgetKit

func shortTime(_ timeZone: TimeZone) -> Date.FormatStyle {
  Date.FormatStyle(date: .omitted, time: .shortened, timeZone: timeZone)
}

func problemKey(_ problem: TakeProblem) -> LocalizedStringKey {
  switch problem {
  case .subscribe: "widget.subscribe"
  case .offline: "widget.offline"
  case .failed: "widget.failed"
  }
}

/// Take for the next dose, or the reason Take can't be offered. They go straight into the widget's
/// own stack, where the reason gets the room it needs to show whole.
struct TakeNext: View {
  let open: OpenDoses?

  var body: some View {
    if let open {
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
