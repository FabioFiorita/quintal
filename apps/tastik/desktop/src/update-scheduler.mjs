/** @param {() => Promise<void>} check */
export function startUpdateChecks(check) {
  void check();
  const timer = setInterval(() => void check(), 6 * 60 * 60 * 1000);
  return () => clearInterval(timer);
}
