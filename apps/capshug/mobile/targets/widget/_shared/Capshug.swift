import Foundation
import QuintalAppleKit
import SwiftUI

enum Capshug {
  static let appGroup =
    Bundle.main.bundleIdentifier?.hasPrefix("com.fabiofiorita.capshug.preview") == true
    ? "group.com.fabiofiorita.capshug.preview"
    : "group.com.fabiofiorita.meumedicamento"
  static let sessionKey = "capshug.session"

  /// The app's colours, from src/ui/theme.css.
  static let violet = Color(light: 0x6d3be6, dark: 0x6d3be6)
  static let selected = Color(light: 0x6d3be6, dark: 0xbba4ff)
  static let coral = Color(light: 0xff6f61, dark: 0xff8e80)
  static let foreground = Color(light: 0x1d1533, dark: 0xf2eefb)
  static let muted = Color(light: 0x6b6385, dark: 0xa79dc2)
  static let surfaceTop = Color(light: 0xfbf8ff, dark: 0x2b1c57)
  static let surfaceBottom = Color(light: 0xf1ecfa, dark: 0x130a2c)
  static let runningLow = Color(light: 0xb45309, dark: 0xfbbf24)
}
