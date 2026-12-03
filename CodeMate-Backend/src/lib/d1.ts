export type D1Value = string | number | null | ArrayBuffer;

export interface D1InsertRows {
  table: string;
  columns: readonly string[];
  rows: readonly (readonly D1Value[])[];
  ignoreDuplicates?: boolean;
}

export interface D1ConditionalInsertRows extends D1InsertRows {
  conditionSql: string;
  conditionValues: readonly D1Value[];
}

function validateInsertShape(table: string, columns: readonly string[], rows: readonly (readonly D1Value[])[]): void {
  if (
    columns.length === 0 ||
    columns.length > 100 ||
    rows.some((row) => row.length !== columns.length)
  ) {
    throw new Error(`Invalid D1 insert shape for ${table}.`);
  }
}

export function insertRows(db: D1Database, input: D1InsertRows): D1PreparedStatement[] {
  const { table, columns, rows, ignoreDuplicates = false } = input;
  validateInsertShape(table, columns, rows);
  const rowsPerStatement = Math.floor(100 / columns.length);
  const columnSql = columns.map((column) => `"${column}"`).join(", ");
  const prefix = `INSERT ${ignoreDuplicates ? "OR IGNORE " : ""}INTO "${table}" (${columnSql}) VALUES `;
  const statements: D1PreparedStatement[] = [];

  for (let offset = 0; offset < rows.length; offset += rowsPerStatement) {
    const chunk = rows.slice(offset, offset + rowsPerStatement);
    const valuesSql = chunk
      .map(() => `(${columns.map(() => "?").join(", ")})`)
      .join(", ");
    const values = chunk.flatMap((row) => [...row]);
    statements.push(db.prepare(prefix + valuesSql).bind(...values));
  }
  return statements;
}

export function insertRowsWhen(
  db: D1Database,
  input: D1ConditionalInsertRows,
): D1PreparedStatement[] {
  const { table, columns, rows, conditionSql, conditionValues } = input;
  validateInsertShape(table, columns, rows);
  // SQLite limits compound SELECT statements to five terms.
  const rowsPerStatement = Math.min(
    5,
    Math.floor((100 - conditionValues.length) / columns.length),
  );
  if (rowsPerStatement < 1) {
    throw new Error(`D1 insert condition leaves no bind parameters for ${table}.`);
  }

  const columnSql = columns.map((column) => `"${column}"`).join(", ");
  const selectSql = `SELECT ${columns.map(() => "?").join(", ")} FROM eligible`;
  const statements: D1PreparedStatement[] = [];

  for (let offset = 0; offset < rows.length; offset += rowsPerStatement) {
    const chunk = rows.slice(offset, offset + rowsPerStatement);
    const sql = `WITH eligible AS (SELECT 1 WHERE ${conditionSql}) INSERT INTO "${table}" (${columnSql}) ${chunk.map(() => selectSql).join(" UNION ALL ")}`;
    const values = [...conditionValues, ...chunk.flatMap((row) => [...row])];
    statements.push(db.prepare(sql).bind(...values));
  }
  return statements;
}

export async function executeD1Batch(
  db: D1Database,
  statements: readonly D1PreparedStatement[],
): Promise<D1Result[]> {
  if (statements.length === 0) return [];
  return db.batch([...statements]);
}
