import { readFileSync, readdirSync } from "fs";
import { join } from "path";
import type { Sql } from "postgres";

// Any constant works, as long as every API replica uses the same one.
const MIGRATION_LOCK_ID = 5_481_331;

// Applies each pending .sql file once, in filename order, inside one transaction, and records
// it in schema_migrations. The transaction-scoped advisory lock makes concurrent runs (several
// replicas starting together) wait for each other. The run that waited then finds nothing to apply.
// Applied files must never be edited; add a new numbered file instead.
export const runMigrations = async (sql: Sql, migrationsDir = join(process.cwd(), 'migrations')) => {
    const files = readdirSync(migrationsDir)
        .filter(f => f.endsWith('.sql'))
        .sort();

    await sql.begin(async (tx) => {
        await tx`SELECT pg_advisory_xact_lock(${MIGRATION_LOCK_ID}::bigint)`;
        // Skip "already exists, skipping" notices from IF NOT EXISTS statements on re-runs.
        await tx`SET LOCAL client_min_messages = warning`;
        await tx`
            CREATE TABLE IF NOT EXISTS schema_migrations (
                filename TEXT PRIMARY KEY,
                applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            )
        `;
        const applied = new Set((await tx<{ filename: string }[]>`SELECT filename FROM schema_migrations`).map(row => row.filename));

        for (const file of files) {
            if (applied.has(file)) continue;
            console.log(`Applying: ${file}`);
            await tx.unsafe(readFileSync(join(migrationsDir, file), 'utf-8'));
            await tx`INSERT INTO schema_migrations (filename) VALUES (${file})`;
            console.log(`Done: ${file}`);
        }
    });
};

if (import.meta.main) {
    const { default: sql } = await import("./dbConnection");
    try {
        await runMigrations(sql);
    }
    catch (err) {
        console.error('Migration failed:', err);
        process.exitCode = 1;
    }
    finally {
        await sql.end();
    }
}
