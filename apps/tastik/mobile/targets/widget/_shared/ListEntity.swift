import AppIntents
import QuintalAppleKit

/// A list as the widget's setting, Siri and iPhone search know it. The old app's widget used this name too.
struct TastikListEntity: IndexedEntity {
  static let typeDisplayRepresentation = TypeDisplayRepresentation(name: "widget.list")
  static let defaultQuery = TastikListQuery()

  let id: String
  let name: String

  init(id: String, name: String) {
    self.id = id
    self.name = name
  }

  init(_ list: WidgetList) {
    self.init(id: list.id, name: list.name)
  }

  var displayRepresentation: DisplayRepresentation {
    DisplayRepresentation(title: "\(name)")
  }
}

struct TastikListQuery: EntityStringQuery {
  /// A list that isn't there anymore, or one chosen in the old app, stays chosen under "List not
  /// found", so the widget asks for another instead of quietly showing a different list.
  func entities(for identifiers: [String]) async throws -> [TastikListEntity] {
    let lists = TastikLists.store.saved()?.snapshot.lists ?? []
    return identifiers.map { id in
      lists.first { $0.id == id }.map(TastikListEntity.init)
        ?? TastikListEntity(id: id, name: words("widget.listNotFound"))
    }
  }

  func entities(matching string: String) async throws -> [TastikListEntity] {
    await TastikLists.current().filter { $0.name.localizedStandardContains(string) }
      .map(TastikListEntity.init)
  }

  func suggestedEntities() async throws -> [TastikListEntity] {
    await TastikLists.current().map(TastikListEntity.init)
  }
}

/// The widget's "+": opens the list in the app, ready to type. iOS opens the app first and runs
/// this inside it, so it belongs to the app as well as the widget.
struct OpenQuickAddIntent: AppIntent {
  static let title: LocalizedStringResource = "widget.quickAdd"
  static let isDiscoverable = false
  static let supportedModes: IntentModes = .foreground(.immediate)

  @Parameter(title: "widget.list")
  var listId: String

  init() {}

  init(listId: String) {
    self.listId = listId
  }

  func perform() async throws -> some IntentResult {
    RequestedPages.open("/lists/\(listId)?add=1")
    Tastik.countUse(of: .widget)
    return .result()
  }
}
