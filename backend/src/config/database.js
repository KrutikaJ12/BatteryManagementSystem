const sql = require('mssql');

let poolPromise;

function getConfig() {
  return {
    server: process.env.DB_SERVER,
    database: process.env.DB_DATABASE,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    options: {
      encrypt: String(process.env.DB_ENCRYPT || 'false').toLowerCase() === 'true',
      trustServerCertificate: String(process.env.DB_TRUST_SERVER_CERTIFICATE || 'true').toLowerCase() === 'true'
    },
    pool: {
      max: Number(process.env.DB_POOL_MAX || 20),
      min: 0,
      idleTimeoutMillis: 20000
    },
    requestTimeout: Number(process.env.DB_REQUEST_TIMEOUT_MS || 60000)
  };
}

function getPool() {
  if (!poolPromise) {
    poolPromise = new sql.ConnectionPool(getConfig())
      .connect()
      .catch((err) => {
        poolPromise = undefined;
        throw err;
      });
  }
  return poolPromise;
}

module.exports = { sql, getPool };
