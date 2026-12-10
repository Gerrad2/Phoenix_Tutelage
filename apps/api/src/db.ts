import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { Pool } from 'pg';

// The Supabase root certificate. Node uses it to confirm it is talking to
// the real Supabase server and not someone pretending to be it.
const caPath = join(process.cwd(), 'certs', 'supabase-ca.pem');
if (!existsSync(caPath)) {
    // Stop the app at startup with a clear message if the file is missing.
    throw new Error(`Missing Supabase CA cert at ${caPath}`);
}
const ca = readFileSync(caPath, 'utf8');

// One shared pool of database connections. The app reuses these instead of
// opening a new connection for every request.
// It logs in as phoenix_auth_login (the backend role), never as postgres.
export const pool = new Pool({
    host: process.env.PGHOST,         // from .env
    port: Number(process.env.PGPORT ?? 5432),
    user: process.env.PGUSER,         // from .env
    password: process.env.PGPASSWORD, // from .env, never in code
    database: process.env.PGDATABASE ?? 'postgres',
    ssl: { ca, rejectUnauthorized: true }, // verify the server. Never set this to false.
    max: 10,                          // at most 10 open connections at once
});