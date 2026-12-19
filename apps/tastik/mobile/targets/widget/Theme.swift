import SwiftUI
import UIKit

/// The app's colours and typeface, from src/ui/theme.css.
enum Theme {
  static let card = color(0xffffff, 0x1d1816)
  static let foreground = color(0x0c0a09, 0xfbfaf9)
  static let mutedForeground = color(0x7c6d67, 0xaba09c)
  static let selected = color(0xbb4d00, 0xfe9a00)

  static let lists: [String: Color] = [
    "stone": color(0x79716b, 0xb4aca7),
    "red": color(0xca4543, 0xf28885),
    "orange": color(0xd06217, 0xf59b62),
    "amber": color(0xc88400, 0xf0ba59),
    "green": color(0x389252, 0x7ccd8e),
    "teal": color(0x128f84, 0x6fcabf),
    "sky": color(0x0c8bbb, 0x71c3ec),
    "blue": color(0x396bcc, 0x81aaf7),
    "violet": color(0x7b57c8, 0xb199f4),
    "pink": color(0xc74c8e, 0xee8dbd),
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

  private static func color(_ light: UInt32, _ dark: UInt32) -> Color {
    Color(UIColor { traits in shade(traits.userInterfaceStyle == .dark ? dark : light) })
  }

  private static func shade(_ hex: UInt32) -> UIColor {
    UIColor(
      red: CGFloat(hex >> 16 & 0xff) / 255, green: CGFloat(hex >> 8 & 0xff) / 255,
      blue: CGFloat(hex & 0xff) / 255, alpha: 1)
  }
}

extension WidgetList {
  var symbol: String { Theme.symbols[icon] ?? "list.bullet" }
  var tint: Color { Theme.lists[color] ?? Theme.mutedForeground }
}
