import { sql } from "drizzle-orm";
import { check, index, integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const anvisaMedicines = sqliteTable(
  "anvisa_medicines",
  {
    registrationNumber: text("registration_number").primaryKey(),
    name: text().notNull(),
    normalizedName: text("normalized_name").notNull(),
    activeIngredient: text("active_ingredient").notNull(),
  },
  (table) => [
    index("anvisa_medicines_normalized_name").on(table.normalizedName, table.registrationNumber),
    check(
      "anvisa_medicines_registration_number",
      sql`length(${table.registrationNumber}) = 9 and ${table.registrationNumber} not glob '*[^0-9]*'`,
    ),
  ],
);

export const anvisaMedicineWords = sqliteTable(
  "anvisa_medicine_words",
  {
    word: text().notNull(),
    registrationNumber: text("registration_number")
      .notNull()
      .references(() => anvisaMedicines.registrationNumber, { onDelete: "cascade" }),
  },
  (table) => [
    primaryKey({ columns: [table.word, table.registrationNumber] }),
    index("anvisa_medicine_words_registration_number").on(table.registrationNumber, table.word),
  ],
);

export const anvisaSync = sqliteTable(
  "anvisa_sync",
  {
    id: integer().primaryKey(),
    etag: text(),
    lastModified: text("last_modified"),
    syncedAt: text("synced_at").notNull(),
    rowCount: integer("row_count").notNull(),
  },
  (table) => [check("anvisa_sync_single_row", sql`${table.id} = 1`)],
);

export const rxTermsMedicines = sqliteTable("rxterms_medicines", {
  rxcui: text("rxcui").notNull(),
  name: text().notNull(),
  normalizedName: text("normalized_name").primaryKey(),
  activeIngredient: text("active_ingredient").notNull(),
});

export const rxTermsWords = sqliteTable(
  "rxterms_words",
  {
    word: text().notNull(),
    normalizedName: text("normalized_name")
      .notNull()
      .references(() => rxTermsMedicines.normalizedName, { onDelete: "cascade" }),
  },
  (table) => [
    primaryKey({ columns: [table.word, table.normalizedName] }),
    index("rxterms_words_name").on(table.normalizedName, table.word),
  ],
);

export const rxTermsSync = sqliteTable("rxterms_sync", {
  release: text().primaryKey(),
  syncedAt: text("synced_at").notNull(),
});
