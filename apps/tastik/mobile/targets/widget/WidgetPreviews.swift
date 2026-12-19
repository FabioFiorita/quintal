#if DEBUG
import SwiftUI
import WidgetKit

/// Each size shows one list of every kind, then the widget's other states.
private enum Sample {
  static let english = entries(
    names: ["Groceries", "Pantry", "Barbecue", "Bakery website", "Beach weekend"],
    items: [
      ["Milk", "Bread", "Bananas", "Coffee", "Dish soap", "Rice", "Eggs", "Tomatoes", "Cheese"],
      ["Toilet paper", "Light bulbs", "Coffee filters", "Laundry soap"],
      ["Meat", "Drinks", "Charcoal", "Ana paid back"],
      ["Write the menu", "Take the photos", "Pick a web address"],
      ["Sunscreen", "Towels", "Tolls", "Book the cabin"],
    ])
  static let portuguese = entries(
    names: ["Mercado", "Despensa", "Churrasco", "Site da padaria", "Fim de semana na praia"],
    items: [
      ["Leite", "Pão", "Bananas", "Café", "Detergente", "Arroz", "Ovos", "Tomates", "Queijo"],
      ["Papel higiênico", "Lâmpadas", "Filtros de café", "Sabão em pó"],
      ["Carne", "Bebidas", "Carvão", "Ana devolveu"],
      ["Escrever o cardápio", "Tirar as fotos", "Escolher o endereço"],
      ["Protetor solar", "Toalhas", "Pedágios", "Reservar a cabana"],
    ])
  static let widget = TastikListWidget(locale: Locale(identifier: "en"))
  static let portugueseWidget = TastikListWidget(locale: Locale(identifier: "pt-BR"))

  private static func entries(names: [String], items: [[String]]) -> [ListEntry] {
    let simple = list(names[0], "cart", "green", items[0].enumerated().map { ticking($1, $0 == 1) })
    let readOnly = list(
      names[0], "cart", "green", items[0].enumerated().map { ticking($1, $0 == 1) }, readOnly: true)
    let stepper = list(
      names[1], "house", "blue", items[1].enumerated().map { counted($1, Double($0)) })
    let calculator = list(
      names[2], "utensils", "red", items[2].enumerated().map { costing($1, Double($0) * 18.5) },
      total: 111)
    let kanban = list(
      names[3], "briefcase", "violet", zip(items[3], [Stage.doing, .todo, .done]).map(card))
    let multi = list(
      names[4], "luggage", "teal",
      [
        ticking(items[4][0], true), counted(items[4][1], 4), costing(items[4][2], 23.4),
        card(items[4][3], .doing),
      ])
    let empty = list(names[0], "cart", "green", [])
    let shown = [simple, stepper, calculator, kanban, multi, readOnly, empty]
    return shown.map { ListEntry(date: .now, state: .list($0)) }
      + [ListEntry.State.listGone, .noLists, .signedOut].map { ListEntry(date: .now, state: $0) }
  }

  private static func list(
    _ name: String, _ icon: String, _ color: String, _ items: [WidgetItem], total: Double? = nil,
    readOnly: Bool = false
  ) -> WidgetList {
    WidgetList(
      id: name, name: name, icon: icon, color: color, hideCheckboxes: false,
      itemCount: items.count, doneCount: items.filter(\.isDone).count, total: total,
      readOnly: readOnly, items: items)
  }

  private static func ticking(_ name: String, _ done: Bool) -> WidgetItem {
    WidgetItem(id: name, name: name, kind: .simple, done: done)
  }

  private static func counted(_ name: String, _ count: Double) -> WidgetItem {
    WidgetItem(id: name, name: name, kind: .stepper, done: false, count: count, step: 1)
  }

  private static func costing(_ name: String, _ amount: Double) -> WidgetItem {
    WidgetItem(id: name, name: name, kind: .calculator, done: false, amount: amount)
  }

  private static func card(_ name: String, _ stage: Stage) -> WidgetItem {
    WidgetItem(id: name, name: name, kind: .kanban, stage: stage)
  }
}

#Preview("Small, en", as: .systemSmall) {
  Sample.widget
} timeline: {
  return Sample.english
}

#Preview("Small, pt-BR", as: .systemSmall) {
  Sample.portugueseWidget
} timeline: {
  return Sample.portuguese
}

#Preview("Medium, en", as: .systemMedium) {
  Sample.widget
} timeline: {
  return Sample.english
}

#Preview("Medium, pt-BR", as: .systemMedium) {
  Sample.portugueseWidget
} timeline: {
  return Sample.portuguese
}

#Preview("Large, en", as: .systemLarge) {
  Sample.widget
} timeline: {
  return Sample.english
}

#Preview("Large, pt-BR", as: .systemLarge) {
  Sample.portugueseWidget
} timeline: {
  return Sample.portuguese
}

#Preview("Extra large, en", as: .systemExtraLarge) {
  Sample.widget
} timeline: {
  return Sample.english
}

#Preview("Extra large, pt-BR", as: .systemExtraLarge) {
  Sample.portugueseWidget
} timeline: {
  return Sample.portuguese
}

#Preview("Circular, en", as: .accessoryCircular) {
  Sample.widget
} timeline: {
  return Sample.english
}

#Preview("Circular, pt-BR", as: .accessoryCircular) {
  Sample.portugueseWidget
} timeline: {
  return Sample.portuguese
}

#Preview("Rectangular, en", as: .accessoryRectangular) {
  Sample.widget
} timeline: {
  return Sample.english
}

#Preview("Rectangular, pt-BR", as: .accessoryRectangular) {
  Sample.portugueseWidget
} timeline: {
  return Sample.portuguese
}

#Preview("Inline, en", as: .accessoryInline) {
  Sample.widget
} timeline: {
  return Sample.english
}

#Preview("Inline, pt-BR", as: .accessoryInline) {
  Sample.portugueseWidget
} timeline: {
  return Sample.portuguese
}
#endif
