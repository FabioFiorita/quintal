export function reportUncaughtPageErrors(
  report: (error: unknown, from: "error" | "promise") => void,
) {
  window.addEventListener("error", (event) => report(event.error ?? event.message, "error"));
  window.addEventListener("unhandledrejection", (event) => report(event.reason, "promise"));
}
