
const sql = require("mssql");

const dbConfig = {
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  server: process.env.DB_SERVER,
  database: process.env.DB_DATABASE,
  port: Number(process.env.DB_PORT),

  options: {
    trustServerCertificate: true,
    encrypt: false,
  },

  pool: {
    max: 10,
    min: 0,
    idleTimeoutMillis: 30000,
  },
};

let pool = null;

const connectDB = async () => {
  try {
    if (pool?.connected) {
      return pool;
    }

    pool = await new sql.ConnectionPool(dbConfig).connect();

    console.log("SQL Server Connected");

    return pool;
  } catch (error) {
    pool = null;
    console.error("SQL Connection Error:", error.message);
    throw error;
  }
};

const getPool = () => {
  if (!pool?.connected) {
    throw new Error("Database not connected.");
  }

  return pool;
};

module.exports = {
  sql,
  connectDB,
  getPool,
};
