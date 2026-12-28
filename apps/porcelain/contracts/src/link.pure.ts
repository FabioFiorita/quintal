const webAddress = /^(https?:\/\/(?:\[[\da-f:.]+\]|[\w.-]+)(?::\d{1,5})?)(?:[/?][^\s#]*)?$/i;

export function machineAddress(written: string) {
  const text = written.trim();
  const whole = /^https?:/i.test(text) ? text : `http://${text}`;
  const found = webAddress.exec(whole)?.[1]?.toLowerCase();
  return found && URL.canParse(found) ? found : undefined;
}

export function readLink(pasted: string): { address?: string; token: string } {
  const text = pasted.trim();
  const [, place = "", token] = /^([^#]*)#(?:[^\s#]*&)?token=([^&\s]+)$/.exec(text) ?? [];
  if (!token) return { token: text };
  const address = machineAddress(place);
  return address ? { address, token } : { token };
}
