const { conn } = require('./base');

exports.save = async (userId, tokenHash) => {
  await (await conn()).query(
    `INSERT INTO RefreshTokens (UserId, TokenHash, ExpiresAt)
     VALUES (?, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL 7 DAY))`,
    [userId, tokenHash]
  );
};

exports.findValid = async (tokenHash) => {
  const [rows] = await (await conn()).query(
    `SELECT t.TokenId, u.UserId, u.Email, u.IsActive, ro.RoleName
     FROM RefreshTokens t
     JOIN Users u ON u.UserId = t.UserId
     JOIN Roles ro ON ro.RoleId = u.RoleId
     WHERE t.TokenHash = ? AND t.RevokedAt IS NULL AND t.ExpiresAt > UTC_TIMESTAMP()`,
    [tokenHash]
  );
  return rows[0];
};

exports.revokeById = async (tokenId) => {
  await (await conn()).query(
    'UPDATE RefreshTokens SET RevokedAt = UTC_TIMESTAMP() WHERE TokenId = ?',
    [tokenId]
  );
};

exports.revokeByHash = async (tokenHash) => {
  await (await conn()).query(
    'UPDATE RefreshTokens SET RevokedAt = UTC_TIMESTAMP() WHERE TokenHash = ? AND RevokedAt IS NULL',
    [tokenHash]
  );
};

exports.revokeAllForUser = async (userId) => {
  await (await conn()).query(
    'UPDATE RefreshTokens SET RevokedAt = UTC_TIMESTAMP() WHERE UserId = ? AND RevokedAt IS NULL',
    [userId]
  );
};
