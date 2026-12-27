// Only in the app. iOS runs an action that the widget also has inside the widget while the app is
// closed, and there it finds no App Shortcuts and refuses. CI compiles only the widget, so it sets
// CHECK_APP_SWIFT to check this file too.
#if canImport(ExpoModulesCore) || CHECK_APP_SWIFT
import AppIntents
import Foundation
import QuintalAppleKit

extension Siri {
  /// Every item on the list, not only the ones widgets keep.
  static func items(of list: TastikListEntity) async throws -> [WidgetItem] {
    let answer = try await TastikLists.store.send("GET", "api/lists/\(list.id)")
    guard let detail = try? JSONDecoder().decode(ListItems.self, from: answer) else {
      throw SiriReply("siri.failed")
    }
    return detail.items
  }

  /// The item the person named. Of two with the same name it takes the one still to do, and when
  /// several names contain the words it asks which one.
  static func item(_ spoken: IntentParameter<String>, on list: TastikListEntity)
    async throws -> WidgetItem
  {
    let items = try await items(of: list)
    if let item = named(spoken.wrappedValue, in: items) { return item }
    let close = items.filter { $0.name.localizedStandardContains(spoken.wrappedValue) }
    if let only = close.first, close.allSatisfy({ $0.name == only.name }) {
      return named(only.name, in: close) ?? only
    }
    guard !close.isEmpty else {
      throw SiriReply("siri.noItem", spoken.wrappedValue, list.name)
    }
    let chosen = try await spoken.requestDisambiguation(
      among: close.map(\.name), dialog: IntentDialog("siri.whichItem"))
    guard let item = named(chosen, in: close) else { throw SiriReply("siri.failed") }
    return item
  }

  private static func named(_ name: String, in items: [WidgetItem]) -> WidgetItem? {
    let same = items.filter {
      $0.name.compare(name, options: [.caseInsensitive, .diacriticInsensitive]) == .orderedSame
    }
    return same.first { !$0.isDone } ?? same.first
  }

  static func change(_ item: WidgetItem, on list: TastikListEntity, to edit: ItemEdit) async throws {
    _ = try await TastikLists.store.change("PATCH", "api/lists/\(list.id)/items/\(item.id)", edit)
    Tastik.countUse(of: .siri)
  }
}

private struct ListItems: Decodable {
  let items: [WidgetItem]
}

struct ItemEdit: Encodable {
  var name: String?
  /// The server takes a new name only for the version of the item it was made on.
  var version: Int?
  var done: Bool?
  var count: Double?
  var stage: Stage?
}

private struct NewItem: Encodable {
  let id = Siri.newId()
  let name: String
}

private struct NewList: Encodable {
  let id: String
  let name: String
  let kind: ListKind
}

private struct ListName: Encodable {
  let name: String
}

enum ListKind: String, AppEnum, Encodable {
  case simple
  case stepper
  case calculator
  case kanban
  case multi

  static let typeDisplayRepresentation = TypeDisplayRepresentation(name: "siri.kind")
  static let caseDisplayRepresentations: [ListKind: DisplayRepresentation] = [
    .simple: "siri.kind.simple",
    .stepper: "siri.kind.stepper",
    .calculator: "siri.kind.calculator",
    .kanban: "siri.kind.kanban",
    .multi: "siri.kind.multi",
  ]
}

extension Stage: AppEnum {
  static let typeDisplayRepresentation = TypeDisplayRepresentation(name: "siri.stage")
  static let caseDisplayRepresentations: [Stage: DisplayRepresentation] = [
    .todo: "widget.stage.todo",
    .doing: "widget.stage.doing",
    .done: "widget.stage.done",
  ]
}

/// "Open Groceries in Tastik".
struct OpenListIntent: OpenIntent {
  static let title: LocalizedStringResource = "siri.openList"

  @Parameter(title: "widget.list", requestValueDialog: IntentDialog("siri.whichList"))
  var target: TastikListEntity

  init() {}

  func perform() async throws -> some IntentResult {
    RequestedPages.open("/lists/\(target.id)")
    Tastik.countUse(of: .siri)
    return .result()
  }
}

/// "Add to Tastik": asks which list and what item.
struct AddItemIntent: AppIntent {
  static let title: LocalizedStringResource = "siri.addItem"

  @Parameter(title: "widget.list", requestValueDialog: IntentDialog("siri.whichList"))
  var list: TastikListEntity

  @Parameter(title: "widget.item", requestValueDialog: IntentDialog("siri.whatItem"))
  var item: String

  init() {}

  func perform() async throws -> some IntentResult & ProvidesDialog {
    _ = try await TastikLists.store.change(
      "POST", "api/lists/\(list.id)/items", NewItem(name: item))
    Tastik.countUse(of: .siri)
    return .result(dialog: Siri.dialog("siri.added"))
  }
}

struct AddItemsIntent: AppIntent {
  static let title: LocalizedStringResource = "siri.addItems"

  @Parameter(title: "widget.list", requestValueDialog: IntentDialog("siri.whichList"))
  var list: TastikListEntity

  @Parameter(title: "siri.items", requestValueDialog: IntentDialog("siri.whatItems"))
  var items: [String]

  init() {}

  func perform() async throws -> some IntentResult & ProvidesDialog {
    let names = items.filter { !$0.allSatisfy(\.isWhitespace) }
    guard !names.isEmpty else { throw $items.needsValueError() }
    for (added, name) in names.enumerated() {
      do {
        _ = try await TastikLists.store.send(
          "POST", "api/lists/\(list.id)/items", NewItem(name: name))
      } catch {
        guard added > 0 else { throw error }
        await TastikLists.store.showChanges()
        throw SiriReply("siri.addedSome", added.formatted(), names.count.formatted())
      }
    }
    await TastikLists.store.showChanges()
    Tastik.countUse(of: .siri)
    return .result(dialog: Siri.dialog("siri.added"))
  }
}

struct ReadListIntent: AppIntent {
  static let title: LocalizedStringResource = "siri.readList"
  private static let mostSpoken = 20

  @Parameter(title: "widget.list", requestValueDialog: IntentDialog("siri.whichList"))
  var list: TastikListEntity

  init() {}

  func perform() async throws -> some IntentResult & ReturnsValue<[String]> & ProvidesDialog {
    let items = try await Siri.items(of: list)
    let open = items.filter { !$0.isDone }.map(\.name)
    Tastik.countUse(of: .siri)
    return .result(value: open, dialog: Self.spoken(open, on: list, empty: items.isEmpty))
  }

  private static func spoken(_ open: [String], on list: TastikListEntity, empty: Bool)
    -> IntentDialog
  {
    if empty { return Siri.dialog("widget.empty") }
    if open.isEmpty { return Siri.dialog("widget.allHidden") }
    if open.count <= mostSpoken {
      return Siri.dialog("siri.read", list.name, open.formatted(.list(type: .and)))
    }
    return Siri.dialog(
      "siri.readStart", list.name, open.prefix(mostSpoken).joined(separator: ", "),
      (open.count - mostSpoken).formatted())
  }
}

struct TickItemIntent: AppIntent {
  static let title: LocalizedStringResource = "siri.tickItem"

  @Parameter(title: "widget.list", requestValueDialog: IntentDialog("siri.whichList"))
  var list: TastikListEntity

  @Parameter(title: "widget.item", requestValueDialog: IntentDialog("siri.whichItem"))
  var item: String

  init() {}

  func perform() async throws -> some IntentResult & ProvidesDialog {
    let chosen = try await Siri.item($item, on: list)
    try await Siri.change(
      chosen, on: list, to: chosen.kind == .kanban ? ItemEdit(stage: .done) : ItemEdit(done: true))
    return .result(dialog: Siri.dialog("siri.ticked", chosen.name))
  }
}

struct SetCountIntent: AppIntent {
  static let title: LocalizedStringResource = "siri.setCount"

  @Parameter(title: "widget.list", requestValueDialog: IntentDialog("siri.whichList"))
  var list: TastikListEntity

  @Parameter(title: "widget.item", requestValueDialog: IntentDialog("siri.whichItem"))
  var item: String

  @Parameter(title: "siri.count", requestValueDialog: IntentDialog("siri.howMany"))
  var count: Double

  init() {}

  func perform() async throws -> some IntentResult & ProvidesDialog {
    let chosen = try await Siri.item($item, on: list)
    guard chosen.kind == .stepper else { throw SiriReply("siri.noCount", chosen.name) }
    guard count >= 0 else { throw $count.needsValueError() }
    try await Siri.change(chosen, on: list, to: ItemEdit(count: count))
    return .result(dialog: Siri.dialog("siri.itemNow", chosen.name, count.formatted()))
  }
}

struct MoveCardIntent: AppIntent {
  static let title: LocalizedStringResource = "siri.moveCard"

  @Parameter(title: "widget.list", requestValueDialog: IntentDialog("siri.whichList"))
  var list: TastikListEntity

  @Parameter(title: "siri.card", requestValueDialog: IntentDialog("siri.whichCard"))
  var card: String

  @Parameter(title: "siri.stage", requestValueDialog: IntentDialog("siri.whichStage"))
  var stage: Stage

  init() {}

  func perform() async throws -> some IntentResult & ProvidesDialog {
    let chosen = try await Siri.item($card, on: list)
    guard chosen.kind == .kanban else { throw SiriReply("siri.noStage", chosen.name) }
    try await Siri.change(chosen, on: list, to: ItemEdit(stage: stage))
    return .result(
      dialog: Siri.dialog(
        "siri.itemNow", chosen.name, words("widget.stage.\(stage.rawValue)")))
  }
}

struct RenameItemIntent: AppIntent {
  static let title: LocalizedStringResource = "siri.renameItem"

  @Parameter(title: "widget.list", requestValueDialog: IntentDialog("siri.whichList"))
  var list: TastikListEntity

  @Parameter(title: "widget.item", requestValueDialog: IntentDialog("siri.whichItem"))
  var item: String

  @Parameter(title: "siri.newName", requestValueDialog: IntentDialog("siri.whatName"))
  var name: String

  init() {}

  func perform() async throws -> some IntentResult & ProvidesDialog {
    let chosen = try await Siri.item($item, on: list)
    try await Siri.change(chosen, on: list, to: ItemEdit(name: name, version: chosen.version))
    return .result(dialog: Siri.dialog("siri.renamed", name))
  }
}

struct CreateListIntent: AppIntent {
  static let title: LocalizedStringResource = "siri.createList"

  @Parameter(title: "siri.name", requestValueDialog: IntentDialog("siri.whatName"))
  var name: String

  @Parameter(title: "siri.kind", default: .simple)
  var kind: ListKind

  init() {}

  func perform() async throws
    -> some IntentResult & ReturnsValue<TastikListEntity> & ProvidesDialog
  {
    let list = NewList(id: Siri.newId(), name: name, kind: kind)
    _ = try await TastikLists.store.change("POST", "api/lists", list)
    TastikShortcutsRefresh.refresh()
    Tastik.countUse(of: .siri)
    UsageEvents.add(
      "list_created", ["kind": kind.rawValue, "created_via": "siri"], appGroup: Tastik.appGroup)
    return .result(
      value: TastikListEntity(id: list.id, name: name),
      dialog: Siri.dialog("siri.listCreated", name))
  }
}

struct RenameListIntent: AppIntent {
  static let title: LocalizedStringResource = "siri.renameList"

  @Parameter(title: "widget.list", requestValueDialog: IntentDialog("siri.whichList"))
  var list: TastikListEntity

  @Parameter(title: "siri.newName", requestValueDialog: IntentDialog("siri.whatName"))
  var name: String

  init() {}

  func perform() async throws -> some IntentResult & ProvidesDialog {
    _ = try await TastikLists.store.change("PATCH", "api/lists/\(list.id)", ListName(name: name))
    TastikShortcutsRefresh.refresh()
    Tastik.countUse(of: .siri)
    return .result(dialog: Siri.dialog("siri.renamed", name))
  }
}

/// What Siri understands without setting anything up. Every action above is also in Shortcuts.
struct TastikShortcuts: AppShortcutsProvider {
  static var appShortcuts: [AppShortcut] {
    AppShortcut(
      intent: OpenListIntent(),
      phrases: [
        "Open \(\.$target) in \(.applicationName)",
        "Open a list in \(.applicationName)",
      ],
      shortTitle: "siri.openList",
      systemImageName: "list.bullet")
    AppShortcut(
      intent: AddItemIntent(),
      phrases: [
        "Add an item in \(.applicationName)",
        "Add to \(.applicationName)",
        "Add to \(\.$list) in \(.applicationName)",
      ],
      shortTitle: "siri.addItem",
      systemImageName: "plus")
  }
}

/// Has Siri read the lists again after the app saves a new snapshot, so "Open Groceries" knows a
/// list made since, and puts the same lists in iPhone search.
@objc(TastikShortcutsRefresh)
final class TastikShortcutsRefresh: NSObject, AppShortcutsRefresh {
  static func refresh() {
    let lists = TastikLists.store.saved()?.snapshot.lists ?? []
    guard AppShortcutNames.changed(to: lists.map { "\($0.id) \($0.name)" }) else { return }
    TastikShortcuts.updateAppShortcutParameters()
    Task { await Spotlight.show(lists.map(TastikListEntity.init)) { "/lists/\($0.id)" } }
  }
}
#endif
