import { describe, expect, it } from "vitest";
import { amountInput, fileSizes, itemPrices, numbers } from "./numbers.ts";

describe("numbers", () => {
  it("formats Brazilian amounts separately from quantities and keeps editable precision", () => {
    expect(numbers("pt-BR", "amount")(1500)).toBe("1.500,00");
    expect(numbers("pt-BR")(1.5)).toBe("1,5");
    expect(amountInput(1500.5, "pt-BR")).toBe("1500,50");
    expect(amountInput(-1.125, "pt-BR")).toBe("-1,125");
    expect(amountInput(0, "pt-BR")).toBe("0,00");
    expect(amountInput(24.9, "en")).toBe("24.90");
  });

  it("writes English amounts with two decimals only when they have cents", () => {
    const amount = numbers("en", "amount");
    expect(amount(11.8)).toBe("11.80");
    expect(amount(12)).toBe("12");
    expect(amount(1500.5)).toBe("1,500.50");
    expect(amount(-18.5)).toBe("−18.50");
    expect(amount(-24)).toBe("−24");
    expect(amount(0)).toBe("0");
    expect(amount(0.1 + 0.2)).toBe("0.30");
    expect(amount(11.999)).toBe("12");
    expect(amount(0.5 * 17.99)).toBe("9");
    expect(amount(0.5 * -23.99)).toBe("−12");
    expect(amountInput(12)).toBe("12");
    expect(amountInput(-1500.5)).toBe("-1500.50");
    expect(amountInput(1.125)).toBe("1.125");
  });

  it("writes a negative amount with a minus sign, not a hyphen", () => {
    expect(numbers("en")(-24)).toBe("−24");
    expect(numbers("pt-BR")(-36.8)).toBe("−36,8");
  });

  it("writes how many only when there isn't exactly one", () => {
    expect(itemPrices("pt-BR")({ amount: 5.9, count: 3 })).toBe("3 × 5,90");
    expect(itemPrices("en")({ amount: 5.9, count: 0.5 })).toBe("0.5 × 5.90");
    expect(itemPrices("en")({ amount: 5.9, count: 1 })).toBe("5.90");
    expect(itemPrices("en")({ amount: 5.9 })).toBe("5.90");
  });

  it("groups and rounds the way each language does", () => {
    expect(numbers("en")(1500)).toBe("1,500");
    expect(numbers("pt-BR")(1500)).toBe("1.500");
    expect(numbers("en")(520.8)).toBe("520.8");
    expect(numbers("en")(1 / 3)).toBe("0.33");
  });

  it("formats on iPhone, where Hermes has no Intl.NumberFormat formatToParts", () => {
    const formatToParts = Object.getOwnPropertyDescriptor(
      Intl.NumberFormat.prototype,
      "formatToParts",
    );
    Reflect.deleteProperty(Intl.NumberFormat.prototype, "formatToParts");
    try {
      expect(numbers("pt-BR")(-36.8)).toBe("−36,8");
      expect(numbers("pt-BR")(1500)).toBe("1.500");
      expect(numbers("en")(4)).toBe("4");
    } finally {
      if (formatToParts) {
        Object.defineProperty(Intl.NumberFormat.prototype, "formatToParts", formatToParts);
      }
    }
  });
});

describe("fileSizes", () => {
  it("writes a file's size in the largest unit that fits, in each language", () => {
    expect(fileSizes("en")(1)).toBe("1 byte");
    expect(fileSizes("en")(999)).toBe("999 bytes");
    expect(fileSizes("en")(1_500)).toBe("2 kB");
    expect(fileSizes("en")(26_214_400)).toBe("26.2 MB");
    expect(fileSizes("pt-BR")(26_214_400)).toBe("26,2 MB");
    expect(fileSizes("pt-BR")(5_000_000_000)).toBe("5 GB");
    expect(fileSizes("pt-BR")(88_428)).toBe("88 kB");
  });

  it("rounds before formatting, because iPhone keeps three decimals on a size", () => {
    const format = Object.getOwnPropertyDescriptor(Intl.NumberFormat.prototype, "format");
    Object.defineProperty(Intl.NumberFormat.prototype, "format", {
      configurable: true,
      get: () => String,
    });
    try {
      expect(fileSizes("pt-BR")(88_428)).toBe("88");
      expect(fileSizes("pt-BR")(26_214_400)).toBe("26.2");
    } finally {
      if (format) Object.defineProperty(Intl.NumberFormat.prototype, "format", format);
    }
  });
});
