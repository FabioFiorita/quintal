import AppIntents
import QuintalAppleKit
import SwiftUI
import WidgetKit

struct ListWidgetView: View {
  @Environment(\.widgetFamily) private var family
  let entry: ListEntry

  var body: some View {
    switch entry.state {
    case .signedOut:
      message("widget.signIn")
    case .noLists:
      message("widget.noLists")
    case .listGone:
      message("widget.listGone")
    case let .list(list):
      view(of: list)
        .widgetURL(URL(string: "\(Tastik.scheme)://lists/\(list.id)"))
    }
  }

  @ViewBuilder
  private func message(_ key: LocalizedStringKey) -> some View {
    if family == .accessoryCircular {
      Image(systemName: "checklist")
        .font(.title2)
        .accessibilityLabel(Text(key))
    } else {
      WidgetMessage(key)
    }
  }

  @ViewBuilder
  private func view(of list: WidgetList) -> some View {
    switch family {
    case .accessoryInline:
      ListInline(list: list)
    case .accessoryCircular:
      ListCircular(list: list)
    case .accessoryRectangular:
      ListRectangular(list: list)
    case .systemSmall:
      ListRows(list: list, rows: 3, compact: true)
    case .systemLarge:
      ListRows(list: list, rows: 8)
    case .systemExtraLarge:
      ListRows(list: list, rows: 8, columns: 2)
    default:
      ListRows(list: list, rows: 3)
    }
  }
}

private func progress(of list: WidgetList, in locale: Locale) -> String {
  guard list.itemCount > 0 else { return words("widget.empty", in: locale) }
  return words(
    "widget.progress", [list.doneCount.formatted(), list.itemCount.formatted()], in: locale)
}

/// Amounts as the app writes them: always with cents in Portuguese, and only when there are any
/// in English.
private func amount(_ value: Double, in locale: Locale) -> String {
  let text = value.formatted(.number.precision(.fractionLength(2)).locale(locale))
  let noCents = (locale.decimalSeparator ?? ".") + "00"
  guard locale.language.languageCode != .portuguese, text.hasSuffix(noCents) else { return text }
  return String(text.dropLast(noCents.count))
}

/// The Home Screen sizes: the list's name, then as many items as fit.
private struct ListRows: View {
  @Environment(\.locale) private var locale
  let list: WidgetList
  let rows: Int
  var columns = 1
  /// The small size, where a row has room for a name and one number.
  var compact = false

  var body: some View {
    VStack(alignment: .leading, spacing: 4) {
      ListHeader(list: list, compact: compact)
      if list.items.isEmpty {
        Text(list.itemCount == 0 ? "widget.empty" : "widget.allHidden")
          .font(Theme.font(14))
          .foregroundStyle(Theme.mutedForeground)
          .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
      } else {
        HStack(alignment: .top, spacing: 20) {
          ForEach(0..<columns, id: \.self) { column($0) }
        }
      }
      if compact, let total = list.total {
        Text(verbatim: words("widget.total", [amount(total, in: locale)], in: locale))
          .font(Theme.font(13, bold: true))
          .foregroundStyle(Theme.foreground)
          .lineLimit(1)
      }
      if list.readOnly {
        Text("widget.readOnly")
          .font(Theme.font(12))
          .foregroundStyle(Theme.mutedForeground)
          .lineLimit(2)
      }
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
  }

  private var rowsPerColumn: Int {
    max(1, rows - (list.readOnly ? 1 : 0) - (compact && list.total != nil ? 1 : 0))
  }

  /// A column keeps room for all its rows, so a short list has rows of the same height.
  private func column(_ index: Int) -> some View {
    let items = Array(list.items.dropFirst(index * rowsPerColumn).prefix(rowsPerColumn))
    return VStack(spacing: 0) {
      ForEach(0..<rowsPerColumn, id: \.self) { row in
        if row < items.count {
          ItemRow(list: list, item: items[row], compact: compact)
            .frame(maxHeight: .infinity)
        } else {
          Color.clear.frame(maxHeight: .infinity)
        }
      }
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity)
  }
}

private struct ListHeader: View {
  @Environment(\.locale) private var locale
  let list: WidgetList
  let compact: Bool

  var body: some View {
    HStack(spacing: 6) {
      Image(systemName: list.symbol)
        .font(.system(size: 14, weight: .semibold))
        .foregroundStyle(list.tint)
        .widgetAccentable()
        .accessibilityHidden(true)
      Text(list.name)
        .font(Theme.font(15, bold: true))
        .foregroundStyle(Theme.foreground)
        .lineLimit(1)
        .minimumScaleFactor(0.8)
      Spacer(minLength: 4)
      if !compact {
        Text(verbatim: summary)
          .font(Theme.font(13))
          .foregroundStyle(Theme.mutedForeground)
          .lineLimit(1)
          .layoutPriority(1)
      }
      if !list.readOnly {
        Button(intent: OpenQuickAddIntent(listId: list.id)) {
          Image(systemName: "plus")
            .font(.system(size: 15, weight: .semibold))
            .foregroundStyle(Theme.selected)
            .frame(width: 28, height: 28)
            .background(Theme.selected.opacity(0.15), in: .circle)
        }
        .buttonStyle(.plain)
        .widgetAccentable()
        .accessibilityLabel(Text(verbatim: words("widget.addTo", [list.name], in: locale)))
      }
    }
  }

  private var summary: String {
    if let total = list.total {
      return words("widget.total", [amount(total, in: locale)], in: locale)
    }
    return list.itemCount == 0 ? "" : progress(of: list, in: locale)
  }
}

private struct ItemRow: View {
  @Environment(\.locale) private var locale
  let list: WidgetList
  let item: WidgetItem
  let compact: Bool

  var body: some View {
    HStack(spacing: 8) {
      mark
      Text(item.name)
        .font(Theme.font(14))
        .strikethrough(item.isDone)
        .foregroundStyle(item.isDone ? Theme.mutedForeground : Theme.foreground)
        .lineLimit(1)
      Spacer(minLength: 4)
      value
    }
  }

  @ViewBuilder
  private var mark: some View {
    if let stage = item.stage {
      StageMark(list: list, item: item, stage: stage)
    } else if list.hideCheckboxes {
      EmptyView()
    } else if list.readOnly {
      MarkCircle(fill: item.isDone ? .full : .empty)
    } else {
      Toggle(
        isOn: item.isDone,
        intent: ChangeItemIntent(item.isDone ? .untick : .tick, item, in: list)
      ) {
        Text(item.name)
      }
      .toggleStyle(TickStyle())
      .accessibilityLabel(Text(item.name))
    }
  }

  @ViewBuilder
  private var value: some View {
    switch item.kind {
    case .simple:
      EmptyView()
    case .stepper:
      if let count = item.count {
        if compact || list.readOnly {
          quiet(count.formatted(.number.precision(.fractionLength(0...2)).locale(locale)))
        } else {
          ItemStepper(list: list, item: item, count: count)
        }
      }
    case .calculator:
      if let cost = item.amount { quiet(amount(cost, in: locale)) }
    case .kanban:
      if !compact, let stage = item.stage {
        quiet(words("widget.stage.\(stage.rawValue)", in: locale))
      }
    }
  }

  private func quiet(_ text: String) -> some View {
    Text(verbatim: text)
      .font(Theme.font(13).monospacedDigit())
      .foregroundStyle(Theme.mutedForeground)
      .lineLimit(1)
      .layoutPriority(1)
  }
}

private struct MarkCircle: View {
  enum Fill: String {
    case empty = "circle"
    case half = "circle.lefthalf.filled"
    case full = "checkmark.circle.fill"
  }

  let fill: Fill

  var body: some View {
    Image(systemName: fill.rawValue)
      .font(.system(size: 20))
      .foregroundStyle(fill == .empty ? Theme.mutedForeground.opacity(0.6) : Theme.selected)
      .widgetAccentable(fill != .empty)
      .frame(width: 24)
      .frame(minHeight: 24, maxHeight: .infinity)
      .contentShape(.rect)
  }
}

private struct TickStyle: ToggleStyle {
  func makeBody(configuration: Configuration) -> some View {
    MarkCircle(fill: configuration.isOn ? .full : .empty)
  }
}

/// Where a Kanban card is. Tapping it moves the card to the next stage; a card that is done has
/// nowhere left to go.
private struct StageMark: View {
  @Environment(\.locale) private var locale
  let list: WidgetList
  let item: WidgetItem
  let stage: Stage

  var body: some View {
    if let next = stage.next, !list.readOnly {
      Button(intent: ChangeItemIntent(next == .done ? .finish : .startDoing, item, in: list)) {
        circle
      }
      .buttonStyle(.plain)
      .accessibilityLabel(
        Text(verbatim: words("widget.moveTo", [item.name, name(of: stage), name(of: next)], in: locale)))
    } else {
      circle.accessibilityLabel(Text(verbatim: name(of: stage)))
    }
  }

  private var circle: some View {
    MarkCircle(fill: fill)
  }

  private var fill: MarkCircle.Fill {
    switch stage {
    case .todo: .empty
    case .doing: .half
    case .done: .full
    }
  }

  private func name(of stage: Stage) -> String {
    words("widget.stage.\(stage.rawValue)", in: locale)
  }
}

private struct ItemStepper: View {
  @Environment(\.locale) private var locale
  let list: WidgetList
  let item: WidgetItem
  let count: Double

  var body: some View {
    HStack(spacing: 4) {
      button(.fewer, "minus", label: "widget.fewer")
        .disabled(count <= 0)
        .opacity(count <= 0 ? 0.4 : 1)
      Text(count, format: .number.precision(.fractionLength(0...2)).locale(locale))
        .font(Theme.font(14, bold: true).monospacedDigit())
        .foregroundStyle(Theme.foreground)
        .lineLimit(1)
        .frame(minWidth: 24)
      button(.more, "plus", label: "widget.increase")
    }
    .layoutPriority(1)
  }

  private func button(_ action: ItemAction, _ symbol: String, label: String) -> some View {
    Button(intent: ChangeItemIntent(action, item, in: list)) {
      Image(systemName: symbol)
        .font(.system(size: 12, weight: .semibold))
        .foregroundStyle(Theme.foreground)
        .frame(width: 28, height: 24)
        .background(Theme.mutedForeground.opacity(0.18), in: .capsule)
    }
    .buttonStyle(.plain)
    .accessibilityLabel(Text(verbatim: words(label, [item.name], in: locale)))
  }
}

private struct ListInline: View {
  @Environment(\.locale) private var locale
  let list: WidgetList

  var body: some View {
    Label {
      Text(verbatim: "\(list.name) · \(progress(of: list, in: locale))")
    } icon: {
      Image(systemName: list.symbol)
    }
  }
}

private struct ListCircular: View {
  @Environment(\.locale) private var locale
  let list: WidgetList

  var body: some View {
    Gauge(value: Double(list.doneCount), in: 0...Double(max(list.itemCount, 1))) {
      Text(list.name)
    } currentValueLabel: {
      Image(systemName: list.symbol)
    }
    .gaugeStyle(.accessoryCircularCapacity)
    .widgetAccentable()
    .accessibilityElement()
    .accessibilityLabel(Text(list.name))
    .accessibilityValue(Text(verbatim: progress(of: list, in: locale)))
  }
}

/// The Lock Screen's rectangle: the list, how far along it is, and what comes next.
private struct ListRectangular: View {
  @Environment(\.locale) private var locale
  let list: WidgetList

  var body: some View {
    VStack(alignment: .leading, spacing: 0) {
      Label {
        Text(list.name)
      } icon: {
        Image(systemName: list.symbol)
      }
      .font(.headline)
      .lineLimit(1)
      .widgetAccentable()
      Text(verbatim: progress(of: list, in: locale))
        .lineLimit(1)
      if let total = list.total {
        Text(verbatim: words("widget.total", [amount(total, in: locale)], in: locale))
          .lineLimit(1)
      } else if let next = list.items.first(where: { !$0.isDone }) {
        Text(next.name)
          .foregroundStyle(.secondary)
          .lineLimit(1)
      }
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
  }
}
