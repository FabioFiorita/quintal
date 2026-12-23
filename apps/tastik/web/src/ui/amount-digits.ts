export function amountDigits(locale: string) {
  return {
    minimumFractionDigits: 2,
    trailingZeroDisplay: locale === "pt-BR" ? "auto" : "stripIfInteger",
  } as const;
}
