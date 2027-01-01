# Apple code

What iOS does that the Swift here can't show:

- **An action the widget also has runs inside the widget** while the app is closed, and there it finds no App Shortcuts and
  refuses. So what Siri offers is only in the app, behind `#if canImport(ExpoModulesCore)`.
- **An intent can't open the app's own links.** It leaves the page in `RequestedPages`, and the app's router opens it.
- **iOS takes about 20 App Shortcut updates in a row**, then ignores most of them without an error. Ask only when a name changed,
  so signing out still gets through.
- **The alarm's intent can report the background with the app on screen.** Queue the page before asking for the foreground.
- **Statistics wait in a file, not in `UserDefaults`**, which needs its own reason in both privacy manifests when a widget
  shares it. They never hold a name, an id or anything a person typed.
- **`MenuTapGuard` goes** once React Native stops pressing what is under a closing menu (react-native#58983).
