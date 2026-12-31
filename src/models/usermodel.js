const { conn } = require('./base');

exports.emailExists = async (email) => {
  const [rows] = await (await conn()).query('SELECT 1 AS x FROM Users WHERE Email = ?', [email]);
  return rows.length > 0;
};

exports.findForLogin = async (email) => {
  const [rows] = await (await conn()).query(
    `SELECT u.UserId, u.Email, u.PasswordHash, u.IsActive, r.RoleName
     FROM Users u JOIN Roles r ON r.RoleId = u.RoleId
     WHERE u.Email = ?`,
    [email]
  );
  return rows[0];
};

exports.createStudentUser = async ({ email, mobile, passwordHash }, tx) => {
  const [res] = await (await conn(tx)).query(
    `INSERT INTO Users (RoleId, Email, Mobile, PasswordHash, IsEmailVerified)
     VALUES ((SELECT RoleId FROM Roles WHERE RoleName = 'Student'), ?, ?, ?, 1)`,
    [email, mobile, passwordHash]
  );
  return res.insertId;
};

exports.findPasswordById = async (userId) => {
  const [rows] = await (await conn()).query(
    'SELECT UserId, PasswordHash FROM Users WHERE UserId = ? AND IsActive = 1',
    [userId]
  );
  return rows[0];
};

exports.updatePassword = async (userId, passwordHash) => {
  await (await conn()).query(
    'UPDATE Users SET PasswordHash = ?, UpdatedAt = UTC_TIMESTAMP() WHERE UserId = ?',
    [passwordHash, userId]
  );
};
