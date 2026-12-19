import AppIntents
import CoreSpotlight

@available(iOS 18, macOS 15, *)
public enum Spotlight {
  /// Puts these in iPhone search in place of the ones of their type there before, so one that was
  /// deleted or signed out of leaves it.
  public static func show<Entity: IndexedEntity>(_ entities: [Entity]) async {
    let index = CSSearchableIndex.default()
    try? await index.deleteAppEntities(ofType: Entity.self)
    try? await index.indexAppEntities(entities)
  }
}
