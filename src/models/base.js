const { pool, getPool } = require('../config/db');

// Returns the transaction connection when passed, otherwise the pool.
async function conn(tx) {
  return tx || (await getPool());
}

// Opens a MySQL transaction returning a dedicated connection.
async function beginTransaction() {
  const p = await getPool();
  const tx = await p.getConnection();
  await tx.beginTransaction();
  return tx;
}

module.exports = { pool, getPool, conn, beginTransaction };
