import sql from "./dbConnection";
import { readFileSync, readdirSync } from "fs";
import { join } from "path";

const runMigrations = async () => {
    try {
        const migrationsDir = join(process.cwd(), 'migrations');
        const files = readdirSync(migrationsDir)
            .filter(f => f.endsWith('.sql'))
            .sort();

        for (const file of files) {
            const query = readFileSync(join(migrationsDir, file), 'utf-8');
            console.log(`Applying: ${file}`);
            await sql.unsafe(query);
            console.log(`Done: ${file}`);
        }
    }
    catch (err) {
        console.error('Migration failed:', err);
        process.exit(1);
    }
    finally {
        await sql.end();
    }

}

export default runMigrations;
