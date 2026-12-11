import AppIntents
import Foundation

/// A medicine as widgets and Siri pick it: the ones the saved snapshot lists, never archived ones.
struct MedicineEntity: AppEntity {
  static let typeDisplayRepresentation = TypeDisplayRepresentation(name: "widget.medicine")
  static let defaultQuery = MedicineQuery()

  let id: String
  let name: String

  init(_ medicine: WidgetMedicine) {
    id = medicine.id
    name = medicine.name
  }

  var displayRepresentation: DisplayRepresentation {
    DisplayRepresentation(title: "\(name)")
  }
}

struct MedicineQuery: EntityStringQuery {
  func entities(for identifiers: [String]) async throws -> [MedicineEntity] {
    await medicines().filter { identifiers.contains($0.id) }
  }

  func entities(matching string: String) async throws -> [MedicineEntity] {
    await medicines().filter {
      $0.name.range(of: string, options: [.caseInsensitive, .diacriticInsensitive]) != nil
    }
  }

  func suggestedEntities() async throws -> [MedicineEntity] {
    await medicines()
  }

  private func medicines() async -> [MedicineEntity] {
    await NextMedicine.medicines().map(MedicineEntity.init)
  }
}
