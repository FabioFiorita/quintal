export function machineAddress(written: string) {
  const text = written.trim();
  if (text === "") return undefined;
  const whole = /^https?:\/\//i.test(text) ? text : `http://${text}`;
  const found = /^(https?:\/\/[^\s/?#@]+)\/?$/i.exec(whole)?.[1]?.toLowerCase();
  return found && URL.canParse(found) ? found : undefined;
}
