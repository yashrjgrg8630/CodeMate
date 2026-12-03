import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";

function parseArgs(args) {
  const parsed = {};
  for (let index = 0; index < args.length; index += 2) {
    const key = args[index];
    const value = args[index + 1];
    if (!["--input", "--output"].includes(key) || !value) {
      throw new Error(
        "Usage: node scripts/postgres-snapshot-to-d1.mjs --input <snapshot-directory> --output <sql-file>",
      );
    }
    parsed[key.slice(2)] = value;
  }
  if (!parsed.input || !parsed.output) {
    throw new Error(
      "Usage: node scripts/postgres-snapshot-to-d1.mjs --input <snapshot-directory> --output <sql-file>",
    );
  }
  return { input: resolve(parsed.input), output: resolve(parsed.output) };
}

function quoteIdentifier(identifier) {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(identifier)) {
    throw new Error(`Unsupported database identifier in snapshot catalog: ${identifier}`);
  }
  return `"${identifier}"`;
}

function quoteString(value) {
  return `'${value.replaceAll("'", "''")}'`;
}

function sqlValue(value, column) {
  if (value === null) return "NULL";
  if (column.data_type === "json" || column.data_type === "jsonb") {
    return quoteString(JSON.stringify(value));
  }
  if (typeof value === "boolean") return value ? "1" : "0";
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new Error("Snapshot contains a non-finite numeric value.");
    return String(value);
  }
  if (typeof value === "string") return quoteString(value);
  throw new Error(`Unsupported value for ${column.column_name} (${column.data_type}).`);
}

function orderedTables(tables, constraints) {
  const names = new Set(tables.map((table) => table.name));
  const dependencies = new Map(tables.map((table) => [table.name, new Set()]));
  for (const table of tables) {
    for (const constraint of constraints[table.name] ?? []) {
      if (constraint.contype !== "f") continue;
      const match = constraint.definition.match(/REFERENCES\s+(?:"([^"]+)"|([A-Za-z0-9_]+))/i);
      const parent = match?.[1] ?? match?.[2];
      if (parent && names.has(parent) && parent !== table.name) {
        dependencies.get(table.name).add(parent);
      }
    }
  }

  const ordered = [];
  const visited = new Set();
  const visiting = new Set();
  function visit(name) {
    if (visited.has(name)) return;
    if (visiting.has(name)) throw new Error(`Cyclic foreign-key dependency found at ${name}.`);
    visiting.add(name);
    for (const dependency of dependencies.get(name) ?? []) visit(dependency);
    visiting.delete(name);
    visited.add(name);
    ordered.push(tables.find((table) => table.name === name));
  }
  for (const table of tables) visit(table.name);
  return ordered;
}

async function main() {
  const { input, output } = parseArgs(process.argv.slice(2));
  const manifest = JSON.parse(await readFile(join(input, "manifest.json"), "utf8"));
  if (manifest.format !== "CodeMate logical PostgreSQL snapshot v1") {
    throw new Error("Unsupported PostgreSQL snapshot format.");
  }
  const catalog = JSON.parse(await readFile(join(input, "schema", "catalog.json"), "utf8"));
  const applicationTables = manifest.tables.filter((table) => table.name !== "_prisma_migrations");
  const rowsByTable = new Map();
  let verifiedSnapshotRows = 0;

  for (const table of manifest.tables) {
    const filePath = resolve(input, table.file);
    const fileRelativeToInput = relative(input, filePath);
    if (
      fileRelativeToInput === ".." ||
      fileRelativeToInput.startsWith(`..${sep}`) ||
      isAbsolute(fileRelativeToInput)
    ) {
      throw new Error(`Snapshot file path escapes the input directory: ${table.name}.`);
    }
    const bytes = await readFile(filePath);
    const digest = createHash("sha256").update(bytes).digest("hex");
    if (digest !== table.sha256) throw new Error(`Checksum mismatch for ${table.name}.`);
    const rows = bytes
      .toString("utf8")
      .split(/\r?\n/)
      .filter(Boolean)
      .map((line) => JSON.parse(line));
    if (rows.length !== table.rows) {
      throw new Error(`Row count mismatch for ${table.name}: expected ${table.rows}, found ${rows.length}.`);
    }
    verifiedSnapshotRows += rows.length;
    if (table.name !== "_prisma_migrations") rowsByTable.set(table.name, rows);
  }
  if (verifiedSnapshotRows !== manifest.totalRows) {
    throw new Error(`Snapshot row total mismatch: expected ${manifest.totalRows}, found ${verifiedSnapshotRows}.`);
  }

  const lines = [];
  let importedRows = 0;
  for (const table of orderedTables(applicationTables, catalog.constraints)) {
    const columns = [...catalog.columns[table.name]].sort(
      (left, right) => left.ordinal_position - right.ordinal_position,
    );
    const columnNames = columns.map((column) => column.column_name);
    const rows = rowsByTable.get(table.name) ?? [];
    for (const row of rows) {
      const actualColumns = Object.keys(row).sort();
      if (actualColumns.join("\0") !== [...columnNames].sort().join("\0")) {
        throw new Error(`Column mismatch in ${table.name}; refusing an incomplete data import.`);
      }
      lines.push(
        `INSERT INTO ${quoteIdentifier(table.name)} (${columnNames.map(quoteIdentifier).join(", ")}) VALUES (${columns
          .map((column) => sqlValue(row[column.column_name], column))
          .join(", ")});`,
      );
      importedRows += 1;
    }
  }

  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, `${lines.join("\n")}\n`, "utf8");
  console.log(
    `Prepared ${importedRows} rows from ${applicationTables.length} application tables; verified all ${verifiedSnapshotRows} snapshot rows and checksums.`,
  );
  console.log(`SQL output: ${output}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
