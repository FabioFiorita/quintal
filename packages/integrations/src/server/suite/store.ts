import { DatabaseSync } from "node:sqlite";
import { sqliteTable, text } from "drizzle-orm/sqlite-core";
import { drizzle } from "drizzle-orm/sqlite-proxy";

const medicines = sqliteTable("medicines", { id: text().primaryKey(), name: text().notNull() });

function localDatabase() {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec("create table medicines (id text primary key, name text not null)");
  return drizzle(async (query, params, method) => {
    const statement = sqlite.prepare(query);
    if (method === "run") {
      statement.run(...(params as string[]));
      return { rows: [] };
    }
    return { rows: statement.all(...(params as string[])).map((row) => Object.values(row)) };
  });
}

export async function failedQuery(marker: string) {
  const db = localDatabase();
  await db.insert(medicines).values({ id: "losartana", name: "Losartana" });
  return db
    .insert(medicines)
    .values({ id: "losartana", name: marker })
    .then(
      () => {
        throw new Error("The second insert should have failed.");
      },
      (error: unknown) => error,
    );
}
