import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sql from "./dbConnection";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const migrationsDir = path.resolve(__dirname, "../../migrations");

const runMigrations = async (): Promise<void> => {
    await sql`
        CREATE TABLE IF NOT EXISTS schema_migrations (
            filename TEXT PRIMARY KEY,
            applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
    `;

    const files = (await readdir(migrationsDir))
        .filter((file) => file.endsWith(".sql"))
        .sort((a, b) => a.localeCompare(b));

    for (const file of files) {
        const [alreadyApplied] = await sql<{ exists: boolean }[]>`
            SELECT EXISTS (
                SELECT 1 FROM schema_migrations WHERE filename = ${file}
            ) AS exists
        `;

        if (alreadyApplied?.exists) {
            continue;
        }

        const migrationPath = path.join(migrationsDir, file);
        const migrationSql = await readFile(migrationPath, "utf-8");

        await sql.begin(async (tx) => {
            await tx.unsafe(migrationSql);
            await tx`
                INSERT INTO schema_migrations (filename)
                VALUES (${file})
            `;
        });

        console.log(`Applied migration: ${file}`);
    }
};

export default runMigrations;
