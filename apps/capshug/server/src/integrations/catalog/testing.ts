import { describe, expect, test } from "vitest";
import type { MedicineCatalog } from "./catalog.pure.ts";
import { losartanaInCatalog, type CatalogEntry } from "./local.pure.ts";

export const catalogEntries = {
  losartana: losartanaInCatalog,
  losartanaFromAnotherMaker: {
    name: "LOSARTANA POTÁSSICA",
    activeIngredient: "losartana potássica",
    catalogCode: "167730461",
  },
  losartanaWithDiuretic: {
    name: "LOSARTANA POTÁSSICA + HIDROCLOROTIAZIDA",
    activeIngredient: "losartana potássica, hidroclorotiazida",
    catalogCode: "167730537",
  },
  tylenol: { name: "TYLENOL", activeIngredient: "paracetamol", catalogCode: "157211214" },
  vitaminB12: {
    name: "VITAMINA B12",
    activeIngredient: "cloridrato de hidroxocobalamina",
    catalogCode: "109740383",
  },
  vitaminD: { name: "VITAMINA D", activeIngredient: "colecalciferol", catalogCode: "114620001" },
  metformina: {
    name: "CLORIDRATO DE METFORMINA",
    activeIngredient: "cloridrato de metformina",
    catalogCode: "105830421",
  },
  glifage: {
    name: "GLIFAGE XR",
    activeIngredient: "cloridrato de metformina",
    catalogCode: "103650127",
  },
  sertralina: {
    name: "CLORIDRATO DE SERTRALINA",
    activeIngredient: "cloridrato de sertralina",
    catalogCode: "105730471",
  },
  enalapril: {
    name: "MALEATO DE ENALAPRIL",
    activeIngredient: "maleato de enalapril",
    catalogCode: "105830361",
  },
  anlodipino: {
    name: "BESILATO DE ANLODIPINO",
    activeIngredient: "besilato de anlodipino",
    catalogCode: "105830533",
  },
  anlodipinoWithLosartana: {
    name: "BESILATO DE ANLODIPINO+LOSARTANA POTÁSSICA",
    activeIngredient: "besilato de anlodipino, losartana potássica",
    catalogCode: "100430987",
  },
} as const satisfies Record<string, CatalogEntry>;

export function testMedicineCatalog(
  name: string,
  setup: (entries: readonly CatalogEntry[]) => Promise<MedicineCatalog>,
) {
  const {
    losartana,
    losartanaFromAnotherMaker,
    losartanaWithDiuretic,
    tylenol,
    vitaminB12,
    vitaminD,
    metformina,
    glifage,
    sertralina,
    enalapril,
    anlodipino,
    anlodipinoWithLosartana,
  } = catalogEntries;
  const namesSuggested = async (catalog: MedicineCatalog, typed: string) =>
    (await catalog.suggest(typed)).map(({ name }) => name);
  const known = [
    losartanaWithDiuretic,
    losartanaFromAnotherMaker,
    losartana,
    tylenol,
    vitaminD,
    vitaminB12,
  ];
  const saltFirst = [
    ...known,
    metformina,
    glifage,
    sertralina,
    enalapril,
    anlodipino,
    anlodipinoWithLosartana,
  ];
  const matchOf = (entry: CatalogEntry) => ({
    activeIngredient: entry.activeIngredient,
    catalogCode: entry.catalogCode,
  });

  describe(name, () => {
    test("links a registered medicine to its leaflet in Anvisa's public search", async () => {
      const catalog = await setup(known);
      const leaflet = await catalog.leaflet(losartana.catalogCode);
      expect(leaflet?.leafletUrl).toBe(
        `https://consultas.anvisa.gov.br/#/bulario/q/?numeroRegistro=${losartana.catalogCode}`,
      );
    });

    test("gives no link for a code that isn't an Anvisa registration it knows", async () => {
      const catalog = await setup(known);
      expect(await catalog.leaflet("not-a-registration")).toBeNull();
      expect(await catalog.leaflet("")).toBeNull();
    });

    test("matches nothing for a medicine it doesn't know", async () => {
      const catalog = await setup(known);
      expect(await catalog.match("Remédio Inventado 10 mg")).toBeNull();
      expect(await catalog.match("Losartanas 50 mg")).toBeNull();
      expect(await catalog.match("Tylen 750 mg")).toBeNull();
      expect(await catalog.match("50 mg")).toBeNull();
    });

    test("matches a product name with its strength, whatever its case and accents", async () => {
      const catalog = await setup(known);
      expect(await catalog.match("Losartana Potássica 50 mg")).toEqual(matchOf(losartana));
      expect(await catalog.match("  LOSARTANA   potassica ")).toEqual(matchOf(losartana));
      expect(await catalog.match("Tylenol 750 mg")).toEqual(matchOf(tylenol));
    });

    test("matches the longest product name the medicine starts with", async () => {
      const catalog = await setup(known);
      expect(await catalog.match("Losartana Potássica + Hidroclorotiazida 50 mg")).toEqual(
        matchOf(losartanaWithDiuretic),
      );
    });

    test("matches a name written without its salt to the plainest product", async () => {
      const catalog = await setup(known);
      expect(await catalog.match("Losartana 50 mg")).toEqual(matchOf(losartana));
      expect(await catalog.match("losartana 50mg")).toEqual(matchOf(losartana));
    });

    test("doesn't guess when products starting with the name hold different ingredients", async () => {
      const catalog = await setup(known);
      expect(await catalog.match("Vitamina 1000 UI")).toBeNull();
      expect(await catalog.match("Vitamina D 2000 UI")).toEqual(matchOf(vitaminD));
    });

    test("suggests each product name once, written as on a box, while it's being typed", async () => {
      const catalog = await setup(known);
      const suggested = [
        { ...matchOf(losartana), name: "Losartana Potássica" },
        { ...matchOf(losartanaWithDiuretic), name: "Losartana Potássica + Hidroclorotiazida" },
      ];
      expect(await catalog.suggest("Lo")).toEqual(suggested);
      expect(await catalog.suggest("  LOSARTANA   potas")).toEqual(suggested);
      expect(await catalog.suggest("losartana potássica +")).toEqual(suggested.toReversed());
      expect(await catalog.suggest("vitamina")).toEqual([
        { ...matchOf(vitaminB12), name: "Vitamina B12" },
        { ...matchOf(vitaminD), name: "Vitamina D" },
      ]);
    });

    test("suggests a generic listed by its salt from the start of the medicine's own name", async () => {
      const catalog = await setup(saltFirst);
      expect(await catalog.suggest("metf")).toEqual([
        { ...matchOf(metformina), name: "Cloridrato de Metformina" },
      ]);
      expect(await namesSuggested(catalog, "Sertral")).toEqual(["Cloridrato de Sertralina"]);
      expect(await namesSuggested(catalog, "enalap")).toEqual(["Maleato de Enalapril"]);
      expect(await namesSuggested(catalog, "ANLODIP")).toEqual([
        "Besilato de Anlodipino",
        "Besilato de Anlodipino+losartana Potássica",
      ]);
    });

    test("suggests names starting with what was typed before names that only contain it", async () => {
      const catalog = await setup(saltFirst);
      expect(await namesSuggested(catalog, "losart")).toEqual([
        "Losartana Potássica",
        "Losartana Potássica + Hidroclorotiazida",
        "Besilato de Anlodipino+losartana Potássica",
      ]);
      expect(await namesSuggested(catalog, "Losartana Potássica +")).toEqual([
        "Losartana Potássica + Hidroclorotiazida",
        "Besilato de Anlodipino+losartana Potássica",
        "Losartana Potássica",
      ]);
    });

    test("suggests names holding a word that starts with each word typed, in any order", async () => {
      const catalog = await setup(saltFirst);
      const withDiuretic = ["Losartana Potássica + Hidroclorotiazida"];
      expect(await namesSuggested(catalog, "losart hidro")).toEqual(withDiuretic);
      expect(await namesSuggested(catalog, "hidro losart")).toEqual(withDiuretic);
      expect(await namesSuggested(catalog, "anlodip losart")).toEqual([
        "Besilato de Anlodipino+losartana Potássica",
      ]);
      expect(await namesSuggested(catalog, "metformina sertralina")).toEqual([]);
    });

    test("reads quotes, operators and symbols as plain text", async () => {
      const catalog = await setup(saltFirst);
      for (const typed of ['"metf"', "metf*", "-metf", "(metf)", "metf'--", "metf:"]) {
        expect(await namesSuggested(catalog, typed), typed).toEqual(["Cloridrato de Metformina"]);
      }
      for (const typed of ['"', "**", "()", "OR", "metf OR sertral", "NOT metf", "%_", "💊💊"]) {
        expect(await catalog.suggest(typed), typed).toEqual([]);
      }
    });

    test("suggests nothing for one letter or a name it doesn't know", async () => {
      const catalog = await setup(known);
      expect(await catalog.suggest("")).toEqual([]);
      expect(await catalog.suggest("l")).toEqual([]);
      expect(await catalog.suggest("Remédio Inventado")).toEqual([]);
      expect(await catalog.suggest("Tylenol 750 mg")).toEqual([]);
    });

    test("suggests at most six names, in alphabetical order", async () => {
      const brands = "ABCDEFGH".split("").map((letter, index) => ({
        name: `ANTIGRIPAL ${letter}`,
        activeIngredient: "paracetamol",
        catalogCode: String(200000000 + index),
      }));
      const catalog = await setup([...brands].reverse());
      expect((await catalog.suggest("antigripal")).map(({ name }) => name)).toEqual([
        "Antigripal A",
        "Antigripal B",
        "Antigripal C",
        "Antigripal D",
        "Antigripal E",
        "Antigripal F",
      ]);
    });
  });
}

const anvisaHeader =
  "TIPO_PRODUTO;NOME_PRODUTO;DATA_FINALIZACAO_PROCESSO;CATEGORIA_REGULATORIA;NUMERO_REGISTRO_PRODUTO;DATA_VENCIMENTO_REGISTRO;NUMERO_PROCESSO;CLASSE_TERAPEUTICA;EMPRESA_DETENTORA_REGISTRO;SITUACAO_REGISTRO;PRINCIPIO_ATIVO";

export const anvisaRows = {
  inactive:
    '"MEDICAMENTO";"AMLODIPINA";"07/08/2002";"Similar";110330025;"082007";"253510363520162";"ANTI-HIPERTENSIVOS SIMPLES";"42493502000141 - SOCIEDADE FARMACÊUTICA HENFER LTDA";"Inativo";',
  empatiq:
    '"MEDICAMENTO";"EMPATIQ";"20/07/2026";"Similar";100330234;"072036";"25351023350202471";"ANTIDIABETICOS";"61230314000175 - LIBBS FARMACÊUTICA LTDA";"Ativo";"empagliflozina"',
  withoutRegistration:
    '"MEDICAMENTO";"FORTEVIRON WP LAB";"27/04/2019";"DINAMIZADO";;"042024";;;"76440528000143 - HOMEOPATIA WALDEMIRO PEREIRA LABORATORIO INDUSTRIAL FARMACEUTIC";"Ativo";',
  ondansetrona:
    '"MEDICAMENTO";"ONDANSETRONA";"20/09/2021";"Genérico";116370168;"092031";"25351490531202166";"ANTIEMETICOS E ANTINAUSEANTES";"58430828000160 - BLAU FARMACÊUTICA S.A.";"Ativo";"cloridrato  de ondansetrona di-hidratado"',
  losartana:
    '"MEDICAMENTO";"LOSARTANA POTÁSSICA";"07/11/2016";"Genérico";105830828;"112026";"25351330226201578";"ANTI-HIPERTENSIVOS SIMPLES";"45992062000165 - GERMED FARMACEUTICA LTDA";"Ativo";"losartana potássica"',
  losartanaFromAnotherMaker:
    '"MEDICAMENTO";"LOSARTANA POTÁSSICA";"07/11/2016";"Genérico";167730461;"112026";"25351330207201541";"ANTI-HIPERTENSIVOS SIMPLES";"05044984000126 - LEGRAND PHARMA INDUSTRIA FARMACEUTICA LTDA";"Ativo";"losartana potássica"',
  losartanaWithDiuretic:
    '"MEDICAMENTO";"LOSARTANA POTÁSSICA + HIDROCLOROTIAZIDA";"10/04/2017";"Genérico";167730537;"042027";"25351490723201524";"ANTI-HIPERTENSIVOS";"05044984000126 - LEGRAND PHARMA INDUSTRIA FARMACEUTICA LTDA";"Ativo";"losartana potássica, hidroclorotiazida"',
  losartanaWithDiureticInactive:
    '"MEDICAMENTO";"LOSARTANA POTÁSSICA + HIDROCLOROTIAZIDA";"10/04/2017";"Genérico";167730537;"042027";"25351490723201524";"ANTI-HIPERTENSIVOS";"05044984000126 - LEGRAND PHARMA INDUSTRIA FARMACEUTICA LTDA";"Inativo";"losartana potássica, hidroclorotiazida"',
  tylenolInactive:
    '"MEDICAMENTO";"TYLENOL";"16/10/2023";"Novo";157211214;"022028";"25351464826202349";"ANALGESICOS NAO NARCOTICOS";"59748988000114 - KENVUE LTDA.";"Inativo";"paracetamol"',
  tylenol:
    '"MEDICAMENTO";"TYLENOL";"16/10/2023";"Novo";157211214;"022028";"25351464826202349";"ANALGESICOS NAO NARCOTICOS";"59748988000114 - KENVUE LTDA.";"Ativo";"paracetamol"',
  withoutActiveIngredient:
    '"MEDICAMENTO";"ZIOR";"10/09/2018";"Similar";105730525;"092028";"25351329135201832";"ANTIMICOTICO";"60659463002992 - ACHÉ LABORATÓRIOS FARMACÊUTICOS S.A";"Ativo";',
  vick: '"MEDICAMENTO";"VICK PYRENA GRIP – 7";"30/08/2021";"Similar";121420672;"082031";"25351098712202134";"PRODUTOS PARA TERAPIA SINTOMATICA DA GRIPE";"59476770000158 - PROCTER & GAMBLE DO BRASIL LTDA.";"Ativo";"paracetamol, maleato de clorfeniramina, cloridrato de fenilefrina"',
  lineBreakInField:
    '"MEDICAMENTO";"TANECROPHYL";"04/02/1975";"Dinamizado";102470044;"022020";"259920143597498";"MEDICAMENTOS DINAMIZADOS COMPOSTOS";"76440528000143 - HOMEOPATIA WALDEMIRO PEREIRA LABORATORIO INDUSTRIAL FARMACEUTIC";"Inativo";"caulophyllum, tanacetum vulgare\n, ruta graveolens l., pulsatilla, sabina"',
};

export const anvisaSample = [
  anvisaRows.inactive,
  anvisaRows.empatiq,
  anvisaRows.withoutRegistration,
  anvisaRows.ondansetrona,
  anvisaRows.losartanaFromAnotherMaker,
  anvisaRows.losartanaWithDiuretic,
  anvisaRows.losartana,
  anvisaRows.losartanaWithDiureticInactive,
  anvisaRows.tylenol,
  anvisaRows.withoutActiveIngredient,
  anvisaRows.vick,
  anvisaRows.tylenolInactive,
  anvisaRows.lineBreakInField,
  anvisaRows.losartana,
];

export const anvisaSampleMedicines = [
  {
    registrationNumber: "100330234",
    name: "EMPATIQ",
    normalizedName: "empatiq",
    activeIngredient: "empagliflozina",
  },
  {
    registrationNumber: "105830828",
    name: "LOSARTANA POTÁSSICA",
    normalizedName: "losartana potassica",
    activeIngredient: "losartana potássica",
  },
  {
    registrationNumber: "116370168",
    name: "ONDANSETRONA",
    normalizedName: "ondansetrona",
    activeIngredient: "cloridrato de ondansetrona di-hidratado",
  },
  {
    registrationNumber: "121420672",
    name: "VICK PYRENA GRIP – 7",
    normalizedName: "vick pyrena grip – 7",
    activeIngredient: "paracetamol, maleato de clorfeniramina, cloridrato de fenilefrina",
  },
  {
    registrationNumber: "157211214",
    name: "TYLENOL",
    normalizedName: "tylenol",
    activeIngredient: "paracetamol",
  },
  {
    registrationNumber: "167730461",
    name: "LOSARTANA POTÁSSICA",
    normalizedName: "losartana potassica",
    activeIngredient: "losartana potássica",
  },
  {
    registrationNumber: "167730537",
    name: "LOSARTANA POTÁSSICA + HIDROCLOROTIAZIDA",
    normalizedName: "losartana potassica + hidroclorotiazida",
    activeIngredient: "losartana potássica, hidroclorotiazida",
  },
];

export function anvisaFileText(rows: readonly string[], header = anvisaHeader) {
  return `${[header, ...rows].join("\n")}\n`;
}

const windows1252Extras = new Map([["–", 0x96]]);

export function windows1252(text: string) {
  return Uint8Array.from(text, (character) => {
    const code = character.charCodeAt(0);
    const byte = windows1252Extras.get(character) ?? (code < 0x80 || code > 0x9f ? code : -1);
    if (byte < 0 || byte > 0xff) throw new Error(`${character} has no Windows-1252 byte.`);
    return byte;
  });
}

export function streamOf(bytes: Uint8Array, chunkSize = bytes.length) {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (let start = 0; start < bytes.length; start += chunkSize) {
        controller.enqueue(bytes.slice(start, start + chunkSize));
      }
      controller.close();
    },
  });
}

export const usEntries = [
  {
    name: "Tylenol (Oral Pill)",
    catalogCode: "rxterms:1187315",
    activeIngredient: "acetaminophen",
  },
  {
    name: "Tylenol (Oral Liquid)",
    catalogCode: "rxterms:1187310",
    activeIngredient: "acetaminophen",
  },
  {
    name: "Children's Tylenol (Chewable)",
    catalogCode: "rxterms:1296526",
    activeIngredient: "acetaminophen",
  },
] as const;

export function testUsCatalog(title: string, setup: () => Promise<MedicineCatalog>) {
  test(title, async () => {
    const catalog = await setup();
    const [pill, liquid, chewable] = usEntries;
    expect(await catalog.suggest("  TÝLe ", "US")).toEqual([liquid, pill, chewable]);
    expect(await catalog.suggest("pil tyl", "US")).toEqual([pill]);
    expect(await catalog.suggest("Tyle", "BR")).toEqual([]);
    expect(await catalog.suggest("Tyle")).toEqual([]);
    for (const region of ["CA", "AU", "NZ"]) {
      expect(await catalog.suggest("Tyle", region)).toEqual([]);
      expect(await catalog.match("Tylenol", region, "500 mg", "pill")).toBeNull();
    }
    expect(await catalog.match("Tylenol", "US", "500 mg", "pill")).toEqual({
      activeIngredient: pill.activeIngredient,
      catalogCode: pill.catalogCode,
    });
    expect(await catalog.match("Tylenol", "US")).toBeNull();
    expect(await catalog.leaflet(pill.catalogCode)).toBeNull();
  });
}
