export function timeFormat(locale: string) {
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
