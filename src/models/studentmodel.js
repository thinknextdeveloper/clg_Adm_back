const { conn } = require('./base');

exports.create = async ({ userId, candidateName, programId, specializationId }, tx) => {
  await (await conn(tx)).query(
    `INSERT INTO Students (UserId, CandidateName, ProgramId, SpecializationId)
     VALUES (?, ?, ?, ?)`,
    [userId, candidateName, programId, specializationId]
  );
};

exports.findByUserId = async (userId) => {
  const [rows] = await (await conn()).query(
    `SELECT s.StudentId, s.CandidateName, s.ProgramId, s.SpecializationId,
            p.Name AS ProgramName, p.DurationMonths, pt.Name AS ProgramType,
            sp.Name AS SpecializationName, u.Email, u.Mobile
     FROM Students s
     JOIN Users u ON u.UserId = s.UserId
     JOIN Programs p ON p.ProgramId = s.ProgramId
     JOIN ProgramTypes pt ON pt.ProgramTypeId = p.ProgramTypeId
     LEFT JOIN Specializations sp ON sp.SpecializationId = s.SpecializationId
     WHERE s.UserId = ?`,
    [userId]
  );
  return rows[0];
};
