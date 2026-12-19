import AppIntents

enum ItemAction: String {
  case tick
  case untick
  case fewer
  case more
  case startDoing
  case finish

  private static let mostCounted = 1_000_000.0

  /// The item's new values, or nothing when the item doesn't take this action.
  func change(of item: WidgetItem) -> ItemChange? {
    switch self {
    case .tick, .untick:
      item.kind == .kanban ? nil : ItemChange(done: self == .tick)
    case .fewer, .more:
      if let count = item.count, let step = item.step {
        ItemChange(count: Self.counted(self == .more ? count + step : count - step))
      } else {
        nil
      }
    case .startDoing, .finish:
      item.kind == .kanban ? ItemChange(stage: self == .finish ? .done : .doing) : nil
    }
  }

  /// Counts keep three decimals, as the app's do.
  private static func counted(_ count: Double) -> Double {
    min(max((count * 1000).rounded() / 1000, 0), mostCounted)
  }
}

/// A tap on an item in the widget. Siri and Shortcuts have their own actions.
struct ChangeItemIntent: AppIntent {
  static let title: LocalizedStringResource = "widget.changeItem"
  static let isDiscoverable = false

  @Parameter(title: "widget.list")
  var listId: String

  @Parameter(title: "widget.item")
  var itemId: String

  @Parameter(title: "widget.change")
  var action: String

  init() {}

  init(_ action: ItemAction, _ item: WidgetItem, in list: WidgetList) {
    self.listId = list.id
    self.itemId = item.id
    self.action = action.rawValue
  }

  func perform() async throws -> some IntentResult {
    if let action = ItemAction(rawValue: action) {
      await ListChanges.shared.make(action, listId: listId, itemId: itemId)
    }
    return .result()
  }
}
