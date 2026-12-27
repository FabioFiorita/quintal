import QuintalAppleKit
import SwiftUI
import WidgetKit

/// The lilac paper behind every Home Screen widget. iOS leaves it out of tinted and clear widgets.
struct WidgetSurface: View {
  var body: some View {
    LinearGradient(
      colors: [Capshug.surfaceTop, Capshug.surfaceBottom], startPoint: .topLeading,
      endPoint: .bottomTrailing)
  }
}

/// A symbol on a round tint: coral once there is a dose to take now, violet otherwise.
struct Badge: View {
  let symbol: String
  var ready = false
  var size: CGFloat = 32

  var body: some View {
    let tint = ready ? Capshug.coral : Capshug.selected
    Image(systemName: symbol)
      .font(.system(size: size * 0.5, weight: .semibold))
      .foregroundStyle(tint)
      .frame(width: size, height: size)
      .background(tint.opacity(0.16), in: .circle)
      .widgetAccentable()
      .accessibilityHidden(true)
  }
}

/// The closest SF Symbol to each form the app draws. A capsule stands for a form this version
/// doesn't know, and for a snapshot an older app wrote.
func formSymbol(_ form: String?) -> String {
  switch form {
  case "pill": "pills.fill"
  case "liquid": "flask.fill"
  case "injection": "syringe.fill"
  case "inhaler": "inhaler.fill"
  case "patch": "bandage.fill"
  case "drops": "drop.fill"
  case "spray": "humidifier.fill"
  case "cream": "hands.and.sparkles.fill"
  case "powder": "shippingbox.fill"
  default: "pill.fill"
  }
}

/// The day or the time of a dose, small, in a tinted capsule.
struct Chip: View {
  let text: String

  var body: some View {
    Text(verbatim: text)
      .font(.caption.weight(.semibold).monospacedDigit())
      .foregroundStyle(Capshug.selected)
      .lineLimit(1)
      .minimumScaleFactor(0.8)
      .padding(.horizontal, 8)
      .padding(.vertical, 3)
      .background(Capshug.selected.opacity(0.14), in: .capsule)
      .widgetAccentable()
  }
}

/// One medicine and its next dose, or why there is none, laid out for the small or medium widget.
/// The details say what each widget adds, such as the stock, and give way to a problem with Take.
struct MedicineCard<Details: View>: View {
  @Environment(\.widgetFamily) private var family
  let name: String
  let form: String?
  let open: OpenDoses?
  var paused = false
  @ViewBuilder let details: Details

  private var ready: Bool { open.map { $0.canTake($0.next) } ?? false }

  var body: some View {
    if family == .systemMedium { medium } else { small }
  }

  private var small: some View {
    VStack(alignment: .leading, spacing: 2) {
      HStack(spacing: 4) {
        Badge(symbol: formSymbol(form), ready: ready)
        Spacer(minLength: 0)
        if let open {
          if ready {
            Chip(text: open.next.dueAt.formatted(shortTime(open.timeZone)))
          } else if let day = open.day(of: open.next) {
            Chip(text: day)
          }
        }
      }
      Spacer(minLength: 2)
      if let open, !ready {
        Text(open.next.dueAt, format: shortTime(open.timeZone))
          .font(.title2.bold())
          .foregroundStyle(Capshug.foreground)
      }
      about
      if open == nil {
        Text(nothing)
          .font(.caption)
          .foregroundStyle(Capshug.muted)
      }
      if let open, ready {
        TakeButton(dose: open.next)
          .padding(.top, 4)
      }
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
  }

  private var medium: some View {
    HStack(spacing: 14) {
      VStack(alignment: .leading, spacing: 2) {
        Badge(symbol: formSymbol(form), ready: ready, size: 38)
        Spacer(minLength: 4)
        about
      }
      .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
      VStack(spacing: 4) {
        if let open {
          if let day = open.day(of: open.next) { Chip(text: day) }
          Text(open.next.dueAt, format: shortTime(open.timeZone))
            .font(.title.bold())
            .foregroundStyle(Capshug.foreground)
            .lineLimit(1)
            .minimumScaleFactor(0.7)
          if ready {
            TakeButton(dose: open.next)
              .padding(.top, 2)
          }
        } else {
          Image(systemName: paused ? "pause.fill" : "checkmark")
            .font(.title2.weight(.semibold))
            .foregroundStyle(Capshug.selected)
            .widgetAccentable()
            .accessibilityHidden(true)
          Text(nothing)
            .font(.subheadline)
            .foregroundStyle(Capshug.muted)
            .multilineTextAlignment(.center)
        }
      }
      .padding(10)
      .frame(maxWidth: .infinity, maxHeight: .infinity)
      .background(Capshug.selected.opacity(0.08), in: ContainerRelativeShape())
    }
  }

  private var nothing: LocalizedStringKey { paused ? "widget.paused" : "widget.nothingToTake" }

  @ViewBuilder
  private var about: some View {
    Text(name)
      .font(.headline)
      .foregroundStyle(Capshug.foreground)
      .lineLimit(open?.problem == nil ? 2 : 1)
      .minimumScaleFactor(0.85)
    if let problem = open?.problem {
      ProblemText(problem: problem)
    } else {
      details
    }
  }
}

/// The one thing a widget says when it has no medicine to show, such as signed out.
struct CapshugMessage: View {
  @Environment(\.widgetFamily) private var family
  let key: LocalizedStringKey
  let symbol: String

  var body: some View {
    switch family {
    case .accessoryInline, .accessoryRectangular, .accessoryCircular:
      WidgetMessage(key)
    case .systemMedium:
      HStack(spacing: 14) {
        Badge(symbol: symbol, size: 52)
        text
        Spacer(minLength: 0)
      }
      .frame(maxWidth: .infinity, maxHeight: .infinity)
    default:
      VStack(alignment: .leading) {
        Badge(symbol: symbol, size: 40)
        Spacer(minLength: 4)
        text
      }
      .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    }
  }

  private var text: some View {
    Text(key)
      .font(.headline)
      .foregroundStyle(Capshug.foreground)
      .minimumScaleFactor(0.8)
  }
}
