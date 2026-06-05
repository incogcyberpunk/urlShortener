import postgres from "postgres";

const dbUser = process.env.DB_USER;
const dbPassword = process.env.DB_PASSWORD || "";
const dbHost = process.env.DB_HOST;
const dbPort = process.env.DB_PORT || "5432";
const dbName = process.env.DB_NAME;

if (!dbUser || !dbHost || !dbPort || !dbName) {
    throw new Error("Missing required DB env vars: DB_USER, DB_HOST, DB_PORT, DB_NAME");
}

const connectionString = `postgres://${encodeURIComponent(dbUser)}:${encodeURIComponent(dbPassword)}@${dbHost}:${dbPort}/${encodeURIComponent(dbName)}`;

const sql = postgres(connectionString)


export default sql
