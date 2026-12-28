const link = /^(https?:\/\/[^/\s#?]+)[^\s#]*#(?:[^\s#]*&)?token=([^&\s]+)$/i;

export function readLink(pasted: string): { address?: string; token: string } {
  const text = pasted.trim();
  const [, address, token] = link.exec(text) ?? [];
  if (address && token) return { address: address.toLowerCase(), token };
  return { token: /[#&]token=([^&\s]+)/.exec(text)?.[1] ?? text };
}

export function machineAddress(written: string) {
  const text = written.trim();
  if (text === "") return undefined;
  const whole = /^https?:\/\//i.test(text) ? text : `http://${text}`;
  const found = /^(https?:\/\/[^\s/?#@]+)\/?$/i.exec(whole)?.[1]?.toLowerCase();
  return found && URL.canParse(found) ? found : undefined;
}
