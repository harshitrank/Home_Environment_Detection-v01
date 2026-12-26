#!/usr/bin/env python3
"""Generate the Supabase PostgreSQL migration from the existing CSV schemas."""

import csv
import re
from pathlib import Path


PROJECT_ROOT = Path(__file__).resolve().parents[1]
TABLES_DIR = PROJECT_ROOT / "frontend" / "web" / "tables"
OUTPUT_PATH = PROJECT_ROOT / "supabase" / "migrations" / "20261223120000_habitat_schema.sql"
REFERENCE = re.compile(
    r"references\s+([A-Za-z_][A-Za-z0-9_]*)\.([A-Za-z_][A-Za-z0-9_]*)",
    re.I,
)
POSTGRES_TYPES = {
    "TEXT": "TEXT",
    "INTEGER": "INTEGER",
    "DATETIME": "TIMESTAMPTZ",
    "TIME": "TIME",
    "BOOLEAN": "BOOLEAN",
    "DECIMAL": "DOUBLE PRECISION",
}


def quote(value):
    return '"' + value.replace('"', '""') + '"'


def create_table(table_name):
    schema_path = TABLES_DIR / f"{table_name}.csv"
    with schema_path.open(newline="", encoding="utf-8") as file:
        rows = list(csv.DictReader(file))

    columns = []
    primary_keys = []
    foreign_keys = []
    for row in rows:
        column_name = row["column_name"].strip()
        data_type = row["data_type"].strip().upper()
        required = row["required"].strip().lower()
        keys = {part.strip().upper() for part in row["key"].split(",")}
        definition = f"{quote(column_name)} {POSTGRES_TYPES[data_type]}"
        if required == "yes":
            definition += " NOT NULL"
        if "UNIQUE" in keys:
            definition += " UNIQUE"
        columns.append(definition)
        if "PK" in keys:
            primary_keys.append(column_name)
        if "FK" in keys:
            match = REFERENCE.search(row["description"])
            if not match:
                raise ValueError(f"Missing foreign key target for {table_name}.{column_name}")
            foreign_keys.append((column_name, *match.groups()))

    if primary_keys:
        columns.append(
            "PRIMARY KEY (" + ", ".join(quote(name) for name in primary_keys) + ")"
        )
    for column_name, target_table, target_column in foreign_keys:
        columns.append(
            f"FOREIGN KEY ({quote(column_name)}) "
            f"REFERENCES {quote(target_table)}({quote(target_column)})"
        )
    return f"CREATE TABLE IF NOT EXISTS {quote(table_name)} (\n  " + ",\n  ".join(columns) + "\n);"


def main():
    with (TABLES_DIR / "index.csv").open(newline="", encoding="utf-8") as file:
        table_names = [row["table_name"].strip() for row in csv.DictReader(file)]

    output = [
        "-- Habitat schema generated from frontend/web/tables/*.csv",
        "BEGIN;",
    ]
    output.extend(create_table(table_name) for table_name in table_names)
    output.append(
        """CREATE TABLE IF NOT EXISTS "app_state" (
  "home_id" TEXT NOT NULL,
  "key_name" TEXT NOT NULL,
  "value_json" JSONB NOT NULL,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY ("home_id", "key_name")
);"""
    )
    output.append("COMMIT;")

    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT_PATH.write_text("\n\n".join(output) + "\n", encoding="utf-8")
    print(f"Generated {OUTPUT_PATH}")


if __name__ == "__main__":
    main()
