// db.js — the one place that talks to PostgreSQL
// -----------------------------------------------------------------------------
// WHY a connection POOL and not one connection:
//   Opening a DB connection is slow (~50ms). A pool keeps a set of them open and
//   hands one to each request, then takes it back. This is how real APIs handle
//   many users at once without crushing the database.
//
// WHY query() takes params separately ($1, $2):
//   This is a PARAMETERISED query. The values never get glued into the SQL string,
//   so an attacker can't inject SQL. This is the #1 web security rule.
//   Interview line: "I always use parameterised queries — never string concatenation."
// -----------------------------------------------------------------------------
const { Pool } = require('pg');
const { getConfig } = require('./config');

let pool = null;

async function getPool() {
  if (pool) return pool;

  const { DATABASE_URL } = await getConfig();

  pool = new Pool({
    connectionString: DATABASE_URL,
    // Azure PostgreSQL Flexible Server REQUIRES SSL. Locally you can turn it off
    // by setting PGSSL=disable in .env.
    ssl: process.env.PGSSL === 'disable' ? false : { rejectUnauthorized: false },
    max: 10,                    // up to 10 open connections
    idleTimeoutMillis: 30000,   // close idle ones after 30s
    connectionTimeoutMillis: 10000,
  });

  pool.on('error', (err) => console.error('[db] idle client error', err.message));
  return pool;
}

// Small helper so routes just write: const rows = await query('SELECT ...', [id])
async function query(text, params) {
  const p = await getPool();
  const result = await p.query(text, params);
  return result.rows;
}

module.exports = { query, getPool };
