const uncounted = "analytics-off";

export function countsThisBrowser(): boolean {
  const choice = new URLSearchParams(location.search).get("count");
  try {
    if (choice === "no") localStorage.setItem(uncounted, "true");
    if (choice === "yes") localStorage.removeItem(uncounted);
    return localStorage.getItem(uncounted) === null;
  } catch {
    return choice !== "no";
  }
}
