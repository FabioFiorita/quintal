import Foundation

enum Tastik {
  static let appGroup = "group.com.fabiofiorita.tastik"
  static let sessionKey = "tastik.session"
}

/// A sentence from the string catalog with its values filled in.
func words(_ key: String, _ values: [String] = [], in locale: Locale = .current) -> String {
  let sentence = LocalizedStringResource(String.LocalizationValue(key), locale: locale)
  return String(format: String(localized: sentence), arguments: values)
}
