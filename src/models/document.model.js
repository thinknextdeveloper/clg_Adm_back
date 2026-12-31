const { conn } = require('./base');

exports.listTypes = async () => {
  const [rows] = await (await conn()).query(
    `SELECT DocType AS docType, Label AS label, RequiredWhen AS requiredWhen, AllowPdf AS allowPdf
     FROM DocumentTypes WHERE IsActive = 1 ORDER BY SortOrder, DocType`
  );
  return rows;
};

// Everything the student uploaded except the passport photo (that has its own step)
exports.listForStudent = async (studentId) => {
  const [rows] = await (await conn()).query(
    `SELECT DocType AS docType, OriginalName AS originalName, MimeType AS mimeType,
            SizeBytes AS sizeBytes, UploadedAt AS uploadedAt
     FROM StudentDocuments WHERE StudentId = ? AND DocType <> 'PHOTO'`,
    [studentId]
  );
  return rows;
};

// Returns the stored filename so the caller can delete the file from disk
exports.remove = async (studentId, docType) => {
  const c = await conn();
  const [rows] = await c.query(
    `SELECT StoredName AS storedName FROM StudentDocuments WHERE StudentId = ? AND DocType = ?`,
    [studentId, docType]
  );
  if (!rows.length) return null;
  await c.query(`DELETE FROM StudentDocuments WHERE StudentId = ? AND DocType = ?`, [
    studentId,
    docType,
  ]);
  return rows[0].storedName;
};
