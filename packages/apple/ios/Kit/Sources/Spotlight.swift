import AppIntents
import CoreSpotlight

@available(iOS 18, macOS 15, *)
public enum Spotlight {
  /// Puts these in iPhone search in place of the ones of their type there before, so one that was
  /// deleted or signed out of leaves it. `page` is the route a tap opens, such as "/medicines/<id>".
  public static func show<Entity: IndexedEntity>(
    _ entities: [Entity], page: (Entity) -> String
  ) async {
    let index = CSSearchableIndex.default()
    let type = String(describing: Entity.self)
    let items = entities.map { entity in
      let item = CSSearchableItem(appEntity: entity)
      item.uniqueIdentifier = page(entity)
      item.domainIdentifier = type
      return item
    }
    try? await index.deleteAppEntities(ofType: Entity.self)
    try? await index.deleteSearchableItems(withDomainIdentifiers: [type])
    try? await index.indexSearchableItems(items)
  }

  /// The page of the search result that opened the app. iOS hands the tap over this way instead of
  /// running the entity's OpenIntent.
  public static func page(from activity: NSUserActivity) -> String? {
    guard activity.activityType == CSSearchableItemActionType else { return nil }
    return activity.userInfo?[CSSearchableItemActivityIdentifier] as? String
  }
}
