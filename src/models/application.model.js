const { conn, beginTransaction } = require('./base');

exports.findByStudent = async (studentId, sessionId) => {
  const [rows] = await (await conn()).query(
    `SELECT ApplicationId AS applicationId, ApplicationNo AS applicationNo,
            Status AS status, SubmittedAt AS submittedAt
     FROM AdmissionApplications WHERE StudentId = ? AND SessionId = ?`,
    [studentId, sessionId]
  );
  return rows[0];
};

exports.create = async ({ studentId, sessionId, sessionName, programId, specializationId }) => {
  const tx = await beginTransaction();
  try {
    const [res] = await tx.query(
      `INSERT INTO AdmissionApplications (StudentId, SessionId, ProgramId, SpecializationId)
       VALUES (?, ?, ?, ?)`,
      [studentId, sessionId, programId, specializationId]
    );
    const id = res.insertId;

    // Application number like APP/2026-2027/0001
    await tx.query(
      `UPDATE AdmissionApplications
       SET ApplicationNo = CONCAT('APP/', ?, '/', LPAD(ApplicationId, 4, '0'))
       WHERE ApplicationId = ?`,
      [sessionName, id]
    );

    await tx.commit();
    return id;
  } catch (e) {
    try { await tx.rollback(); } catch { }
    throw e;
  } finally {
    tx.release();
  }
};

// Returns true only if the application was still a Draft (protects against double submit)
exports.markSubmitted = async (applicationId, tx) => {
  const [res] = await (await conn(tx)).query(
    `UPDATE AdmissionApplications
     SET Status = 'Submitted', SubmittedAt = UTC_TIMESTAMP(), UpdatedAt = UTC_TIMESTAMP()
     WHERE ApplicationId = ? AND Status = 'Draft'`,
    [applicationId]
  );
  return res.affectedRows > 0;
};
