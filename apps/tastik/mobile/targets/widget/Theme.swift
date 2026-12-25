import QuintalAppleKit
import SwiftUI

/// The app's colours and typeface, from src/ui/theme.css.
enum Theme {
  static let card = Color(light: 0xffffff, dark: 0x1d1816)
  static let foreground = Color(light: 0x0c0a09, dark: 0xfbfaf9)
  static let mutedForeground = Color(light: 0x7c6d67, dark: 0xaba09c)
  static let selected = Color(light: 0xbb4d00, dark: 0xfe9a00)

  static let lists: [String: Color] = [
    "stone": Color(light: 0x79716b, dark: 0xb4aca7),
    "red": Color(light: 0xca4543, dark: 0xf28885),
    "orange": Color(light: 0xd06217, dark: 0xf59b62),
    "amber": Color(light: 0xc88400, dark: 0xf0ba59),
    "green": Color(light: 0x389252, dark: 0x7ccd8e),
    "teal": Color(light: 0x128f84, dark: 0x6fcabf),
    "sky": Color(light: 0x0c8bbb, dark: 0x71c3ec),
    "blue": Color(light: 0x396bcc, dark: 0x81aaf7),
    "violet": Color(light: 0x7b57c8, dark: 0xb199f4),
    "pink": Color(light: 0xc74c8e, dark: 0xee8dbd),
  ]

  /// The closest SF Symbol to each icon a list can have.
  static let symbols = [
    "list": "list.bullet",
    "cart": "cart",
    "luggage": "suitcase.rolling",
    "house": "house",
    "gift": "gift",
    "utensils": "fork.knife",
    "book": "book",
    "briefcase": "briefcase",
    "heart": "heart",
    "star": "star",
    "plane": "airplane",
    "wrench": "wrench.adjustable",
    "dumbbell": "dumbbell",
    "paw": "pawprint",
    "car": "car",
    "sprout": "leaf",
  ]

  static func font(_ size: CGFloat, bold: Bool = false) -> Font {
    .custom(bold ? "Figtree-Bold" : "Figtree-Regular", size: size, relativeTo: .subheadline)
  }
}

extension WidgetList {
  var symbol: String { Theme.symbols[icon] ?? "list.bullet" }
  var tint: Color { Theme.lists[color] ?? Theme.mutedForeground }
}
