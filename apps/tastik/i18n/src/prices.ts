import { createPricing } from "@quintal/i18n";

export const pricing = createPricing({
  en: { currency: "USD", yearly: 14.99, monthly: 2.99 },
  "pt-BR": { currency: "BRL", yearly: 59.9, monthly: 14.9 },
});
