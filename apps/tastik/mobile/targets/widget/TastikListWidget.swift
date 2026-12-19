import AppIntents
import SwiftUI
import WidgetKit

@main
struct TastikWidgets: WidgetBundle {
  var body: some Widget {
    TastikListWidget()
  }
}

/// The widget's setting: which list it shows. The old app's widget used this name and parameter
/// too, so one already on a Home Screen keeps its setting and asks for a list again.
struct SelectWidgetListIntent: WidgetConfigurationIntent {
  static let title: LocalizedStringResource = "widget.name"
  static let description = IntentDescription("widget.description")
  static let isDiscoverable = false

  @Parameter(title: "widget.list")
  var list: TastikListEntity?

  init() {}
}

struct ListEntry: TimelineEntry {
  enum State {
    case signedOut
    case noLists
    case listGone
    case list(WidgetList)
  }

  let date: Date
  let state: State
}

struct TastikListWidget: Widget {
  /// The previews show the widget in Brazilian Portuguese through this.
  var locale = Locale.current

  var body: some WidgetConfiguration {
    // The old app's widget kind, so one already on a Home Screen stays there.
    AppIntentConfiguration(
      kind: "TastikListWidget", intent: SelectWidgetListIntent.self, provider: ListProvider()
    ) { entry in
      ListWidgetView(entry: entry)
        .environment(\.locale, locale)
        .containerBackground(Theme.card, for: .widget)
    }
    .configurationDisplayName("widget.name")
    .description("widget.description")
    .supportedFamilies([
      .systemSmall, .systemMedium, .systemLarge, .systemExtraLarge,
      .accessoryCircular, .accessoryRectangular, .accessoryInline,
    ])
  }
}

struct ListProvider: AppIntentTimelineProvider {
  func placeholder(in context: Context) -> ListEntry {
    ListEntry(date: .now, state: .noLists)
  }

  func snapshot(for configuration: SelectWidgetListIntent, in context: Context) async -> ListEntry {
    entry(for: configuration, at: .now)
  }

  func timeline(for configuration: SelectWidgetListIntent, in context: Context) async -> Timeline<
    ListEntry
  > {
    let now = Date.now
    await ListChanges.shared.refreshIfOld(now: now)
    let minutes: TimeInterval = WaitingChanges.read().isEmpty ? 30 : 5
    return Timeline(
      entries: [entry(for: configuration, at: now)],
      policy: .after(now.addingTimeInterval(minutes * 60)))
  }

  /// Until someone chooses a list, the widget shows the one changed last.
  private func entry(for configuration: SelectWidgetListIntent, at now: Date) -> ListEntry {
    guard let lists = ListChanges.shown()?.lists else {
      return ListEntry(date: now, state: .signedOut)
    }
    guard let latest = lists.first else { return ListEntry(date: now, state: .noLists) }
    guard let chosen = configuration.list?.id else {
      return ListEntry(date: now, state: .list(latest))
    }
    return ListEntry(
      date: now, state: lists.first { $0.id == chosen }.map(ListEntry.State.list) ?? .listGone)
  }
}
