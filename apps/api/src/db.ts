import { Pool } from 'pg';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const required = ['PGHOST', 'PGUSER', 'PGPASSWORD'] as const;
for (const key of required) {
    if (!process.env[key]) throw new Error(`${key} is not set`);
}

// Connects as phoenix_auth_login (backend role). Never the postgres superuser.
export const pool = new Pool({
    host: process.env.PGHOST,
    port: Number(process.env.PGPORT ?? 5432),
    user: process.env.PGUSER,
    password: process.env.PGPASSWORD,
    database: process.env.PGDATABASE ?? 'postgres',

    ssl: {
        ca: readFileSync(join(process.cwd(), 'certs', 'supabase-ca.pem'), 'utf8'),
        rejectUnauthorized: true,
    },
    max: 10,
});