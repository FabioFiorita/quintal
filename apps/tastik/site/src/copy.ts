import type { ListSeed, ListType, Stage } from "./features/try-a-list/list.ts";

export const locales = ["en", "pt-BR"] as const;
export type Locale = (typeof locales)[number];

export const appIds = ["calendar", "reminders", "notes", "sheet", "tastik"] as const;
export type AppId = (typeof appIds)[number];

function examples(seeds: Record<ListType, ListSeed>) {
  return seeds;
}

const en = {
  meta: {
    title: "Tastik: lists without deadlines",
    description:
      "Tastik keeps the lists you keep: what to buy, what to pack, what a trip cost, what's left to do. Five kinds of list, on iPhone, iPad, Mac and the web. Your first week is free.",
  },
  alternate: { locale: "pt-BR", path: "/pt-BR", label: "Português" },
  nav: { signIn: "Sign in", home: "Tastik home" },
  hero: {
    title: "Lists without deadlines.",
    lead: "Every app on your phone has a job. Tastik's job is the lists you keep: what to buy, what to pack, what a trip cost, what's left to do in the kitchen.",
    cta: "Start your free week",
    afterTrial: "Then {price} a year",
    mapLabel: "What each app is for",
  },
  apps: {
    calendar: {
      name: "Calendar",
      job: "When things happen",
      say: "Calendar keeps what has a day and a time. The dentist on Tuesday lives here.",
    },
    reminders: {
      name: "Reminders",
      job: "What's due, and by when",
      say: "Reminders keeps what's due. A packing list there turns red the day you leave.",
    },
    notes: {
      name: "Notes",
      job: "What you write down",
      say: "Notes keeps what you write. “6 lemons” in a note is just words: it can't count.",
    },
    sheet: {
      name: "Spreadsheet",
      job: "The big sums, at a desk",
      say: "A spreadsheet does the big sums at a desk. On a phone, adding one row is a fight.",
    },
    tastik: {
      name: "Tastik",
      job: "The lists you keep: counts, totals, stages",
      say: "",
    },
  } satisfies Record<AppId, { name: string; job: string; say: string }>,
  phone: {
    label: "A phone's home screen with a Tastik widget",
    clock: "9:41",
    tiles: {
      calendar: "Calendar",
      reminders: "Reminders",
      notes: "Notes",
      sheet: "Sheet",
      maps: "Maps",
      weather: "Weather",
      music: "Music",
      settings: "Settings",
    },
    weekday: "TUE",
    widget: {
      name: "Groceries",
      count: "{count} items",
      fewer: "{name}, fewer",
      more: "{name}, more",
      items: [
        { name: "Lemons", value: 6, step: 1 },
        { name: "Oat milk", value: 2, step: 1 },
        { name: "Eggs", value: 12, step: 6 },
      ],
    },
  },
  tryList: {
    title: "Five kinds of list. Try them.",
    lead: "Tick things off, change the counts, drag the kitchen jobs along. Nothing here is saved.",
    kinds: "Kind of list",
    labels: {
      simple: "Simple",
      stepper: "Stepper",
      calculator: "Calculator",
      kanban: "Kanban",
      multi: "Multi",
    } satisfies Record<ListType, string>,
    stages: { todo: "To Do", doing: "Doing", done: "Done" } satisfies Record<Stage, string>,
    progress: "{done} of {total} done",
    newItem: "New item",
    add: "Add",
    addPlaceholder: "Add an item",
    total: "Total",
    fewer: "{name}, fewer",
    more: "{name}, more",
    moveTo: "{name}: {stage}. Move to {next}",
    cardHint: "Drag it, or press Space to pick it up and the arrow keys to move it.",
    announce: {
      grab: "Picked up {name}. {column}, {position} of {total}. Use the arrow keys to move it, Space to drop it.",
      move: "{column}, {position} of {total}.",
      drop: "Dropped {name} in {column}, {position} of {total}.",
      cancel: "Put {name} back in {column}.",
    },
    examples: examples({
      simple: {
        name: "Lisbon trip",
        note: "Tick it and it's done. For packing, errands and anything you check off.",
        items: [
          { type: "simple", name: "Passport", done: true },
          { type: "simple", name: "Light jacket" },
          { type: "simple", name: "Walking shoes" },
          { type: "simple", name: "Charger" },
        ],
      },
      stepper: {
        name: "Groceries",
        note: "Each row keeps a count you nudge with + and −. Eggs can go up by six.",
        items: [
          { type: "stepper", name: "Lemons", value: 6 },
          { type: "stepper", name: "Oat milk", value: 2, done: true },
          { type: "stepper", name: "Eggs", value: 12, step: 6 },
          { type: "stepper", name: "Olive oil", value: 1 },
        ],
      },
      calculator: {
        name: "Trip costs",
        note: "Each row is an amount, and the list adds them up. A refund is just a minus.",
        total: true,
        items: [
          { type: "calculator", name: "Flat, 3 nights", value: 420, done: true },
          { type: "calculator", name: "Train from the airport", value: 36.8 },
          { type: "calculator", name: "Dinner at the market", value: 88 },
          { type: "calculator", name: "Museum refund", value: -24 },
        ],
      },
      kanban: {
        name: "Kitchen",
        note: "Work moves through To Do, Doing and Done. Drag a card along as it moves. On a phone, drag it by the dots.",
        items: [
          { type: "kanban", name: "Order the sink", stage: "todo" },
          { type: "kanban", name: "Paint the ceiling", stage: "todo" },
          { type: "kanban", name: "Quote from the plumber", stage: "doing" },
          { type: "kanban", name: "Pick the tiles", stage: "done" },
        ],
      },
      multi: {
        name: "Moving house",
        note: "Mix kinds in one list: something to tick, a count, an amount and a stage, side by side.",
        items: [
          { type: "simple", name: "Book the van", done: true },
          { type: "stepper", name: "Boxes", value: 20, step: 5 },
          { type: "calculator", name: "Deposit", value: 1500 },
          { type: "kanban", name: "Pack the books", stage: "doing" },
        ],
      },
    }),
  },
  assistant: {
    title: "Your AI assistant can keep the lists too.",
    lead: "Connect Tastik to the AI assistant you already use. Once you sign in and say yes, it works on the same lists you see in the app.",
    can: [
      "Make a list from a message, a recipe or an email",
      "Add, change and tick off items",
      "Attach a file, such as a boarding pass",
      "Find anything you keep",
    ],
    promise: "You choose whether it can only read your lists, or change them too.",
    ask: "Make me a packing list for Lisbon, three days in May. Attach my boarding pass.",
    steps: [
      "Made a list called Lisbon, May",
      "Added five things to pack",
      "Attached your boarding pass to Passport",
    ],
    list: "Lisbon, May",
    items: ["Passport", "Light jacket", "Walking shoes", "Charger", "Sunscreen"],
    attached: "Boarding pass",
  },
  buy: {
    title: "Your first week is free.",
    lead: "Use every kind of list for {days} days. If Tastik earns its place on your home screen, keep it for {price} a year.",
    features: [
      "Five kinds of list, from checklists to kanban",
      "Widgets on your home screen",
      "Siri and Shortcuts",
      "Your lists on iPhone, iPad, Mac and the web",
      "Share a list with family or friends",
      "Your AI assistant can keep them too",
    ],
    plans: "Choose a plan",
    yearly: "Yearly",
    weekly: "Weekly",
    yearlyNote: "Save {saving} compared with weekly",
    weeklyNote: "Stop any week",
    byMonth: "{price} a month",
    byWeek: "a week",
    cta: "Start your free week",
    fineYearly:
      "Free for {days} days, then {price} a year. Cancel in Settings before the week ends and you pay nothing.",
    fineWeekly:
      "Free for {days} days, then {price} a week. Cancel in Settings before the week ends and you pay nothing.",
    sample: "Sample prices. The App Store shows the real price in your currency.",
  },
  footer: { publisher: "Made by Fábio Fiorita", assistants: "For AI assistants" },
};

export type Copy = typeof en;

const ptBR: Copy = {
  meta: {
    title: "Tastik: listas sem prazo",
    description:
      "O Tastik guarda as listas que você mantém: o que comprar, o que levar na mala, quanto custou a viagem, o que falta fazer. Cinco tipos de lista, no iPhone, iPad, Mac e na web. A primeira semana é grátis.",
  },
  alternate: { locale: "en", path: "/", label: "English" },
  nav: { signIn: "Entrar", home: "Início do Tastik" },
  hero: {
    title: "Listas sem prazo.",
    lead: "Cada app do seu celular tem uma função. A do Tastik são as listas que você mantém: o que comprar, o que levar na mala, quanto custou a viagem, o que falta fazer na cozinha.",
    cta: "Comece sua semana grátis",
    afterTrial: "Depois, {price} por ano",
    mapLabel: "Para que serve cada app",
  },
  apps: {
    calendar: {
      name: "Calendário",
      job: "Quando as coisas acontecem",
      say: "O Calendário guarda o que tem dia e hora. O dentista de terça fica lá.",
    },
    reminders: {
      name: "Lembretes",
      job: "O que tem prazo, e qual",
      say: "Os Lembretes guardam o que tem prazo. Uma lista de mala ali fica vermelha no dia da viagem.",
    },
    notes: {
      name: "Notas",
      job: "O que você anota",
      say: "As Notas guardam o que você escreve. “6 limões” numa nota são só palavras: ela não conta.",
    },
    sheet: {
      name: "Planilha",
      job: "As contas grandes, no computador",
      say: "A planilha faz as contas grandes no computador. No celular, adicionar uma linha é uma briga.",
    },
    tastik: {
      name: "Tastik",
      job: "As listas que você mantém: quantidades, totais, etapas",
      say: "",
    },
  },
  phone: {
    label: "A tela inicial de um celular com um widget do Tastik",
    clock: "9:41",
    tiles: {
      calendar: "Calendário",
      reminders: "Lembretes",
      notes: "Notas",
      sheet: "Planilha",
      maps: "Mapas",
      weather: "Tempo",
      music: "Música",
      settings: "Ajustes",
    },
    weekday: "TER",
    widget: {
      name: "Mercado",
      count: "{count} itens",
      fewer: "{name}, menos",
      more: "{name}, mais",
      items: [
        { name: "Limões", value: 6, step: 1 },
        { name: "Leite de aveia", value: 2, step: 1 },
        { name: "Ovos", value: 12, step: 6 },
      ],
    },
  },
  tryList: {
    title: "Cinco tipos de lista. Experimente.",
    lead: "Marque o que já foi, mude as quantidades, arraste as tarefas da cozinha. Nada aqui fica salvo.",
    kinds: "Tipo de lista",
    labels: {
      simple: "Simples",
      stepper: "Contador",
      calculator: "Calculadora",
      kanban: "Kanban",
      multi: "Misto",
    },
    stages: { todo: "A fazer", doing: "Fazendo", done: "Feito" },
    progress: "{done} de {total} feitos",
    newItem: "Novo item",
    add: "Adicionar",
    addPlaceholder: "Adicione um item",
    total: "Total",
    fewer: "{name}, menos",
    more: "{name}, mais",
    moveTo: "{name}: {stage}. Mover para {next}",
    cardHint: "Arraste, ou aperte Espaço para pegar e as setas para mover.",
    announce: {
      grab: "{name} na mão. {column}, {position} de {total}. Use as setas para mover e Espaço para soltar.",
      move: "{column}, {position} de {total}.",
      drop: "{name} solto em {column}, {position} de {total}.",
      cancel: "{name} voltou para {column}.",
    },
    examples: examples({
      simple: {
        name: "Viagem a Lisboa",
        note: "Marcou, está feito. Para a mala, as tarefas da rua e tudo que você confere.",
        items: [
          { type: "simple", name: "Passaporte", done: true },
          { type: "simple", name: "Casaco leve" },
          { type: "simple", name: "Tênis para caminhar" },
          { type: "simple", name: "Carregador" },
        ],
      },
      stepper: {
        name: "Mercado",
        note: "Cada linha guarda uma quantidade que você ajusta no + e no −. Ovos sobem de seis em seis.",
        items: [
          { type: "stepper", name: "Limões", value: 6 },
          { type: "stepper", name: "Leite de aveia", value: 2, done: true },
          { type: "stepper", name: "Ovos", value: 12, step: 6 },
          { type: "stepper", name: "Azeite", value: 1 },
        ],
      },
      calculator: {
        name: "Gastos da viagem",
        note: "Cada linha é um valor, e a lista soma tudo. Um estorno é só um número negativo.",
        total: true,
        items: [
          { type: "calculator", name: "Apartamento, 3 noites", value: 420, done: true },
          { type: "calculator", name: "Trem do aeroporto", value: 36.8 },
          { type: "calculator", name: "Jantar no mercado", value: 88 },
          { type: "calculator", name: "Estorno do museu", value: -24 },
        ],
      },
      kanban: {
        name: "Cozinha",
        note: "As tarefas passam por A fazer, Fazendo e Feito. Arraste o cartão conforme ele avança. No celular, arraste pelos pontinhos.",
        items: [
          { type: "kanban", name: "Comprar a pia", stage: "todo" },
          { type: "kanban", name: "Pintar o teto", stage: "todo" },
          { type: "kanban", name: "Orçamento do encanador", stage: "doing" },
          { type: "kanban", name: "Escolher o azulejo", stage: "done" },
        ],
      },
      multi: {
        name: "Mudança",
        note: "Tipos diferentes na mesma lista: algo para marcar, uma quantidade, um valor e uma etapa, lado a lado.",
        items: [
          { type: "simple", name: "Reservar a van", done: true },
          { type: "stepper", name: "Caixas", value: 20, step: 5 },
          { type: "calculator", name: "Caução", value: 1500 },
          { type: "kanban", name: "Encaixotar os livros", stage: "doing" },
        ],
      },
    }),
  },
  assistant: {
    title: "Seu assistente de IA também cuida das listas.",
    lead: "Conecte o Tastik ao assistente de IA que você já usa. Depois que você entra e autoriza, ele mexe nas mesmas listas que você vê no app.",
    can: [
      "Criar uma lista a partir de uma mensagem, uma receita ou um e-mail",
      "Adicionar, mudar e marcar itens",
      "Anexar um arquivo, como um cartão de embarque",
      "Encontrar qualquer coisa que você guarda",
    ],
    promise: "Você escolhe se ele só pode ler suas listas ou também mudá-las.",
    ask: "Faz uma lista de mala para Lisboa, três dias em maio. Anexa meu cartão de embarque.",
    steps: [
      "Criei uma lista chamada Lisboa, maio",
      "Adicionei cinco coisas para levar",
      "Anexei seu cartão de embarque ao Passaporte",
    ],
    list: "Lisboa, maio",
    items: ["Passaporte", "Casaco leve", "Tênis para caminhar", "Carregador", "Protetor solar"],
    attached: "Cartão de embarque",
  },
  buy: {
    title: "A primeira semana é grátis.",
    lead: "Use todos os tipos de lista por {days} dias. Se o Tastik merecer um lugar na sua tela inicial, fique com ele por {price} por ano.",
    features: [
      "Cinco tipos de lista, do checklist ao kanban",
      "Widgets na tela inicial",
      "Siri e Atalhos",
      "Suas listas no iPhone, iPad, Mac e na web",
      "Compartilhe uma lista com a família ou os amigos",
      "Seu assistente de IA também pode cuidar delas",
    ],
    plans: "Escolha um plano",
    yearly: "Anual",
    weekly: "Semanal",
    yearlyNote: "Economize {saving} em relação ao semanal",
    weeklyNote: "Pare quando quiser",
    byMonth: "{price} por mês",
    byWeek: "por semana",
    cta: "Comece sua semana grátis",
    fineYearly:
      "Grátis por {days} dias, depois {price} por ano. Cancele nos Ajustes antes de a semana acabar e você não paga nada.",
    fineWeekly:
      "Grátis por {days} dias, depois {price} por semana. Cancele nos Ajustes antes de a semana acabar e você não paga nada.",
    sample: "Preços de exemplo. A App Store mostra o preço real na sua moeda.",
  },
  footer: { publisher: "Feito por Fábio Fiorita", assistants: "Para assistentes de IA" },
};

export const copy: Record<Locale, Copy> = { en, "pt-BR": ptBR };

export const appStoreUrl = "https://apps.apple.com/app/tastik-tasks-and-lists/id6459197048";
export const signInUrl = "https://app.tastik.fabiofiorita.com/sign-in";

export function homePath(locale: Locale): string {
  return locale === "en" ? "/" : `/${locale}`;
}
