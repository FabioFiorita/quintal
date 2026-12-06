import { constants, DatabaseSync, type SQLInputValue, type StatementSync } from "node:sqlite";

const boundParametersPerQuery = 100;

type Row = Record<string, unknown>;

export interface D1Meta {
  duration: number;
  size_after: number;
  rows_read: number;
  rows_written: number;
  last_row_id: number;
  changed_db: boolean;
  changes: number;
}

export interface D1Result<T = Row> {
  success: true;
  meta: D1Meta;
  results: T[];
}

const d1Errors = new WeakSet<Error>();

function d1Error(kind: string, message: string, cause?: unknown) {
  const error = new Error(`${kind}: ${message}`, cause === undefined ? undefined : { cause });
  d1Errors.add(error);
  return error;
}

function parameterCount(sql: string) {
  let highest = 0;
  for (let index = 0; index < sql.length; index += 1) {
    const char = sql[index]!;
    if (char === "'" || char === '"' || char === "`" || char === "[") {
      const close = char === "[" ? "]" : char;
      index = sql.indexOf(close, index + 1);
      if (index === -1) break;
    } else if (char === "-" && sql[index + 1] === "-") {
      index = sql.indexOf("\n", index);
      if (index === -1) break;
    } else if (char === "/" && sql[index + 1] === "*") {
      index = sql.indexOf("*/", index + 2) + 1;
      if (index === 0) break;
    } else if (char === "?") {
      const digits = /^\d+/.exec(sql.slice(index + 1))?.[0];
      highest = digits ? Math.max(highest, Number(digits)) : highest + 1;
      index += digits?.length ?? 0;
    } else if (char === ":" || char === "@" || char === "$") {
      const name = /^[A-Za-z_]\w*/.exec(sql.slice(index + 1))?.[0];
      if (name) {
        highest += 1;
        index += name.length;
      }
    }
  }
  return highest;
}

function hasSecondStatement(sql: string, prepared: string) {
  return sql
    .slice(sql.indexOf(prepared) + prepared.length)
    .replace(/--[^\n]*|\/\*[\s\S]*?\*\//g, "")
    .replace(/[\s;]/g, "").length;
}

function toSqlite(value: unknown): SQLInputValue {
  if (value === null || typeof value === "number" || typeof value === "string") return value;
  if (typeof value === "boolean") return value ? 1 : 0;
  if (value instanceof ArrayBuffer) return new Uint8Array(value);
  if (ArrayBuffer.isView(value)) {
    return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  }
  const shown =
    typeof value === "bigint" || typeof value === "symbol" || value === undefined
      ? String(value)
      : "[object Object]";
  throw d1Error("D1_TYPE_ERROR", `Type '${typeof value}' not supported for value '${shown}'`);
}

function fromSqlite(value: unknown) {
  return value instanceof Uint8Array ? Array.from(value) : value;
}

function asD1Error(error: unknown) {
  if (error instanceof Error && d1Errors.has(error)) return error;
  return d1Error("D1_ERROR", error instanceof Error ? error.message : String(error), error);
}

class InProcessD1 {
  readonly #sqlite: DatabaseSync;
  readonly #statements = new Map<string, { statement: StatementSync; parameters: number }>();
  readonly #totalChanges: StatementSync;
  readonly #lastRowId: StatementSync;
  #ownTransaction = false;

  constructor(sqlite: DatabaseSync) {
    this.#sqlite = sqlite;
    this.#totalChanges = sqlite.prepare("SELECT total_changes() AS value");
    this.#lastRowId = sqlite.prepare("SELECT last_insert_rowid() AS value");
  }

  #read(statement: StatementSync) {
    return Number(statement.get()?.value ?? 0);
  }

  #compile(sql: string) {
    const cached = this.#statements.get(sql);
    if (cached) return cached;
    const statement = this.#sqlite.prepare(sql);
    if (hasSecondStatement(sql, statement.sourceSQL)) {
      throw new Error(
        "The test database runs one SQL statement per prepare(). Split the statements and pass them to batch().",
      );
    }
    const compiled = { statement, parameters: parameterCount(sql) };
    this.#statements.set(sql, compiled);
    return compiled;
  }

  execute(sql: string, values: readonly SQLInputValue[], arrays: boolean) {
    try {
      if (!sql.trim()) throw new Error("No SQL statements detected.");
      const { statement, parameters } = this.#compile(sql);
      if (values.length !== parameters) {
        throw new Error("Wrong number of parameter bindings for SQL query.");
      }
      const columns = statement.columns().map(({ name }) => name);
      const before = this.#read(this.#totalChanges);
      statement.setReturnArrays(arrays);
      const rows: unknown[] = columns.length > 0 ? statement.all(...values) : [];
      if (columns.length === 0) statement.run(...values);
      const changes = this.#read(this.#totalChanges) - before;
      const lastRowId = this.#read(this.#lastRowId);
      const results = arrays
        ? (rows as unknown[][]).map((row) => row.map(fromSqlite))
        : (rows as Row[]).map((row) =>
            Object.fromEntries(Object.entries(row).map(([key, value]) => [key, fromSqlite(value)])),
          );
      const meta: D1Meta = {
        duration: 0,
        size_after: 0,
        rows_read: 0,
        rows_written: 0,
        last_row_id: lastRowId,
        changed_db: changes > 0,
        changes,
      };
      return { columns, results, meta };
    } catch (error) {
      throw asD1Error(error);
    }
  }

  transaction<T>(work: () => T): T {
    this.#ownTransaction = true;
    this.#sqlite.exec("BEGIN");
    this.#ownTransaction = false;
    try {
      const result = work();
      this.#ownTransaction = true;
      this.#sqlite.exec("COMMIT");
      return result;
    } catch (error) {
      this.#ownTransaction = true;
      this.#sqlite.exec("ROLLBACK");
      throw error;
    } finally {
      this.#ownTransaction = false;
    }
  }

  get ownTransaction() {
    return this.#ownTransaction;
  }
}

export class TestD1PreparedStatement {
  readonly #database: InProcessD1;
  readonly #sql: string;
  readonly #values: readonly SQLInputValue[];

  constructor(database: InProcessD1, sql: string, values: readonly SQLInputValue[] = []) {
    this.#database = database;
    this.#sql = sql;
    this.#values = values;
  }

  bind(...values: unknown[]) {
    return new TestD1PreparedStatement(this.#database, this.#sql, values.map(toSqlite));
  }

  runNow<T = Row>(): D1Result<T> {
    const { results, meta } = this.#database.execute(this.#sql, this.#values, false);
    return { success: true, meta, results: results as T[] };
  }

  async first<T = Row>(column?: string): Promise<T | null> {
    const [row] = this.runNow<Row>().results;
    if (!row) return null;
    if (column === undefined) return row as T;
    if (!(column in row)) throw d1Error("D1_COLUMN_NOTFOUND", `Column not found (${column})`);
    return row[column] as T;
  }

  async all<T = Row>() {
    return this.runNow<T>();
  }

  async run<T = Row>() {
    return this.runNow<T>();
  }

  async raw<T = unknown[]>(options?: { columnNames?: boolean }): Promise<T[]> {
    const { columns, results } = this.#database.execute(this.#sql, this.#values, true);
    return (options?.columnNames ? [columns, ...results] : results) as T[];
  }
}

export class TestD1Database {
  readonly #database: InProcessD1;

  constructor(database: InProcessD1) {
    this.#database = database;
  }

  prepare(sql: string) {
    return new TestD1PreparedStatement(this.#database, sql);
  }

  async batch<T = Row>(statements: TestD1PreparedStatement[]): Promise<D1Result<T>[]> {
    if (statements.length === 0) throw d1Error("D1_ERROR", "No SQL statements detected.");
    return this.#database.transaction(() => statements.map((statement) => statement.runNow<T>()));
  }

  async exec(sql: string) {
    const statements = sql.split("\n").filter((line) => line.trim());
    for (const statement of statements) this.prepare(statement).runNow();
    return { count: statements.length, duration: 0 };
  }
}

export function inProcessD1() {
  const sqlite = new DatabaseSync(":memory:", {
    enableForeignKeyConstraints: true,
    limits: { variableNumber: boundParametersPerQuery },
  });
  const database = new InProcessD1(sqlite);
  sqlite.setAuthorizer((action) =>
    (action === constants.SQLITE_TRANSACTION || action === constants.SQLITE_SAVEPOINT) &&
    !database.ownTransaction
      ? constants.SQLITE_DENY
      : constants.SQLITE_OK,
  );
  return { db: new TestD1Database(database), close: () => sqlite.close() };
}
