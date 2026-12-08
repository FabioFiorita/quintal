export function around(text: string, piece: string): readonly [string, string] | undefined {
  const at = text.indexOf(piece);
  return at === -1 ? undefined : [text.slice(0, at), text.slice(at + piece.length)];
}

export function wallClock(locale: string) {
  const format = new Intl.DateTimeFormat(locale, {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
  });
  return (time: string) => {
    const [hours = 0, minutes = 0] = time.split(":").map(Number);
    return format.format(Date.UTC(2026, 0, 5, hours, minutes));
  };
}
