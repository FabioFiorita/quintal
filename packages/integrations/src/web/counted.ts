const uncounted = "analytics-off";

export function countsThisBrowser(address = location.href): boolean {
  const choice = new URL(address).searchParams.get("count");
  try {
    if (choice === "no") localStorage.setItem(uncounted, "true");
    if (choice === "yes") localStorage.removeItem(uncounted);
    return localStorage.getItem(uncounted) === null;
  } catch {
    return choice !== "no";
  }
}
