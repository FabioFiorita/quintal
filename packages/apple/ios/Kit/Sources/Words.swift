import Foundation

/// A sentence from the app's string catalog with its values filled in. A widget passes the language
/// it was asked to draw in; everything else speaks the phone's.
public func words(_ key: String, _ values: [String] = [], in locale: Locale? = nil) -> String {
  let key = String.LocalizationValue(key)
  let sentence =
    locale.map { String(localized: LocalizedStringResource(key, locale: $0)) }
    ?? String(localized: key)
  return String(format: sentence, arguments: values)
}
