const mysql = require("mysql2/promise");
require("dotenv").config();

let pool;

function createDatabasePool() {
  if (process.env.DATABASE_URL) {
    return mysql.createPool(process.env.DATABASE_URL);
  }

  if (
    process.env.DB_SERVER &&
    process.env.DB_NAME &&
    process.env.DB_USER &&
    process.env.DB_PASSWORD
  ) {
    return mysql.createPool({
      host: process.env.DB_SERVER,
      port: Number(process.env.DB_PORT || 3306),
      database: process.env.DB_NAME,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0
    });
  }

  throw new Error(
    "Database settings missing. DATABASE_URL ya DB_SERVER, DB_NAME, DB_USER, DB_PASSWORD add karo."
  );
}

pool = createDatabasePool();

let connectionChecked = false;

async function getPool() {
  try {
    if (!connectionChecked) {
      await pool.query("SELECT 1");
      connectionChecked = true;
      console.log("MySQL database connected successfully");
    }

    return pool;
  } catch (error) {
    console.error("MySQL connection failed:", error.message);
    throw error;
  }
}

module.exports = {
  pool,
  getPool
};