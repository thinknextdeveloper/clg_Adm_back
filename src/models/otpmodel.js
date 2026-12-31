const { conn } = require('./base');

exports.countRecent = async (email, seconds = 60) => {
  const [rows] = await (await conn()).query(
    `SELECT COUNT(*) AS c FROM OTPVerification
     WHERE Email = ? AND Purpose = 'REGISTER'
       AND CreatedAt > DATE_SUB(UTC_TIMESTAMP(), INTERVAL ? SECOND)`,
    [email, seconds]
  );
  return rows[0].c;
};

exports.create = async (email, otpHash) => {
  await (await conn()).query(
    `INSERT INTO OTPVerification (Email, OtpHash, Purpose, ExpiresAt)
     VALUES (?, ?, 'REGISTER', DATE_ADD(UTC_TIMESTAMP(), INTERVAL 10 MINUTE))`,
    [email, otpHash]
  );
};

exports.findLatestPending = async (email) => {
  const [rows] = await (await conn()).query(
    `SELECT OtpId, OtpHash, Attempts FROM OTPVerification
     WHERE Email = ? AND Purpose = 'REGISTER' AND IsVerified = 0 AND ExpiresAt > UTC_TIMESTAMP()
     ORDER BY OtpId DESC LIMIT 1`,
    [email]
  );
  return rows[0];
};

exports.addAttempt = async (otpId) => {
  await (await conn()).query(
    'UPDATE OTPVerification SET Attempts = Attempts + 1 WHERE OtpId = ?',
    [otpId]
  );
};

exports.markVerified = async (otpId) => {
  await (await conn()).query('UPDATE OTPVerification SET IsVerified = 1 WHERE OtpId = ?', [otpId]);
};

exports.hasRecentVerified = async (email) => {
  const [rows] = await (await conn()).query(
    `SELECT OtpId FROM OTPVerification
     WHERE Email = ? AND Purpose = 'REGISTER' AND IsVerified = 1
       AND CreatedAt > DATE_SUB(UTC_TIMESTAMP(), INTERVAL 30 MINUTE)
     ORDER BY OtpId DESC LIMIT 1`,
    [email]
  );
  return rows.length > 0;
};

exports.deleteForEmail = async (email, tx) => {
  await (await conn(tx)).query(
    `DELETE FROM OTPVerification WHERE Email = ? AND Purpose = 'REGISTER'`,
    [email]
  );
};
