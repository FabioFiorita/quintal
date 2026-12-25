import AppIntents
import Foundation
import QuintalAppleKit

/// A medicine as widgets, Siri and Spotlight know it: the ones the saved snapshot lists, never
/// archived ones.
struct MedicineEntity: IndexedEntity {
  static let typeDisplayRepresentation = TypeDisplayRepresentation(name: "widget.medicine")
  static let defaultQuery = MedicineQuery()

  let id: String
  let label: String

  init(_ medicine: WidgetMedicine) {
    id = medicine.id
    label = medicine.label
  }

  var displayRepresentation: DisplayRepresentation {
    DisplayRepresentation(title: "\(label)")
  }
}

struct MedicineQuery: EntityStringQuery {
  func entities(for identifiers: [String]) async throws -> [MedicineEntity] {
    await medicines().filter { identifiers.contains($0.id) }
  }

  func entities(matching string: String) async throws -> [MedicineEntity] {
    await medicines().filter {
      $0.label.range(of: string, options: [.caseInsensitive, .diacriticInsensitive]) != nil
    }
  }

  func suggestedEntities() async throws -> [MedicineEntity] {
    await medicines()
  }

  private func medicines() async -> [MedicineEntity] {
    await NextMedicine.medicines().map(MedicineEntity.init)
  }
}
