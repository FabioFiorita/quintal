import { createTranslator } from "@quintal/i18n";
import { createLanguage } from "@quintal/i18n/language";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach } from "vitest";
import { exampleWording, type ExampleLocale } from "../../testing/example-product.ts";

const { LanguageProvider } = createLanguage(createTranslator(exampleWording));

export function useTestRoot() {
  let root: Root;
  let container: HTMLDivElement;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(() => {
    root.unmount();
    container.remove();
  });

  return function render(shown: ReactNode, locale: ExampleLocale) {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    root.render(
      <LanguageProvider locale={locale}>
        <QueryClientProvider client={queryClient}>{shown}</QueryClientProvider>
      </LanguageProvider>,
    );
  };
}
