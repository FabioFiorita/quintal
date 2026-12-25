import { createPricing } from "@quintal/i18n";

export const pricing = createPricing({
  en: { currency: "USD", yearly: 19.99, monthly: 3.99 },
  "pt-BR": { currency: "BRL", yearly: 79.99, monthly: 19.9 },
});
