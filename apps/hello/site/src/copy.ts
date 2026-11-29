export const copy = {
  en: {
    alternate: { locale: "pt-BR", path: "/pt-br/", label: "Português" },
    title: "A small app for saying hello.",
    description: "Type a name and add a greeting. See your recent greetings in one place.",
    source: "View source on GitHub",
    recent: "Recent greetings",
    greetings: ["Hello, Ada!", "Hello, Grace!"],
  },
  "pt-BR": {
    alternate: { locale: "en", path: "/", label: "English" },
    title: "Um pequeno app para dizer olá.",
    description:
      "Digite um nome e adicione uma saudação. Veja suas saudações recentes em um só lugar.",
    source: "Veja o código no GitHub",
    recent: "Saudações recentes",
    greetings: ["Olá, Ada!", "Olá, Grace!"],
  },
} as const;
