import AppIntents
import QuintalAppleKit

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
