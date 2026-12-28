const link = /^(https?:\/\/[^/\s#?]+)[^\s#]*#(?:[^\s#]*&)?token=([^&\s]+)$/i;

export function readLink(pasted: string): { address?: string; token: string } {
  const text = pasted.trim();
  const [, address, token] = link.exec(text) ?? [];
  if (address && token) return { address: address.toLowerCase(), token };
  return { token: /[#&]token=([^&\s]+)/.exec(text)?.[1] ?? text };
}
