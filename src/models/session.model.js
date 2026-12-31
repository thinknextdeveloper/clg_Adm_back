const { conn } = require('./base');

exports.getActive = async () => {
  const [rows] = await (await conn()).query(
    `SELECT SessionId, Name FROM AdmissionSessions WHERE IsActive = 1 ORDER BY SessionId DESC LIMIT 1`
  );
  return rows[0];
};
