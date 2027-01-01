# Patches

Each one goes once a release has the fix.

- **@vitest/browser-playwright**: a browser test that clicked as its file started could reach the previous file's page
  and fail with "Frame was detached". Waits for vitest-dev/vitest#11876 and #11928.
- **react-native-keyboard-controller**: on iPad, the keyboard's height was wrong in a small window and after a turn. These are
  upstream's own fixes: kirillzyusko/react-native-keyboard-controller#1677 (in 1.22.8), #1871 and #1841. Waits for Expo
  to pick a version with all three.
- **react-native-reorderable-list** has three parts:
  - On Android, an item lifted but never followed the finger in a list with pull to refresh. Waits for
    omahili/react-native-reorderable-list#78.
  - `dragBounds` keeps a dragged row inside its own tag, as on the web. Waits for a way to bound a drag.
  - Autoscroll stops at the list's real ends, and the lifted row stays out from under a header drawn over the list. React
    Native's `scrollTo` can't pass offset 0 on iOS, where a large title puts the top above it.
