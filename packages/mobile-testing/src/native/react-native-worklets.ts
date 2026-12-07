export function scheduleOnRN<Args extends unknown[]>(run: (...args: Args) => void, ...args: Args) {
  run(...args);
}
