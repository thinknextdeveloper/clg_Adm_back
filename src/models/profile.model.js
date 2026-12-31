const { conn, beginTransaction } = require('./base');

// ---------- personal ----------
exports.getPersonal = async (studentId) => {
  const [rows] = await (await conn()).query(
    `SELECT FirstName AS firstName, MiddleName AS middleName, LastName AS lastName,
            DATE_FORMAT(DateOfBirth, '%Y-%m-%d') AS dateOfBirth,
            Gender AS gender, Category AS category, Religion AS religion, Nationality AS nationality,
            BloodGroup AS bloodGroup, AadhaarNo AS aadhaar,
            FatherName AS fatherName, FatherMobile AS fatherMobile,
            MotherName AS motherName, MotherMobile AS motherMobile,
            AddressLine AS addressLine, Country AS country, City AS city, State AS state,
            Pincode AS pincode, IsPermanentSame AS isPermanentSame, PermanentAddress AS permanentAddress
     FROM StudentPersonalDetails WHERE StudentId = ?`,
    [studentId]
  );
  return rows[0];
};

exports.upsertPersonal = async (studentId, d) => {
  const same = d.isPermanentSame ? 1 : 0;
  const pa = d.isPermanentSame ? null : d.permanentAddress;
  await (await conn()).query(
    `INSERT INTO StudentPersonalDetails
       (StudentId, FirstName, MiddleName, LastName, DateOfBirth, Gender, Category, Religion,
        Nationality, BloodGroup, AadhaarNo, FatherName, FatherMobile, MotherName, MotherMobile,
        AddressLine, Country, City, State, Pincode, IsPermanentSame, PermanentAddress)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       FirstName = VALUES(FirstName), MiddleName = VALUES(MiddleName), LastName = VALUES(LastName),
       DateOfBirth = VALUES(DateOfBirth), Gender = VALUES(Gender), Category = VALUES(Category),
       Religion = VALUES(Religion), Nationality = VALUES(Nationality), BloodGroup = VALUES(BloodGroup),
       AadhaarNo = VALUES(AadhaarNo), FatherName = VALUES(FatherName), FatherMobile = VALUES(FatherMobile),
       MotherName = VALUES(MotherName), MotherMobile = VALUES(MotherMobile), AddressLine = VALUES(AddressLine),
       Country = VALUES(Country), City = VALUES(City), State = VALUES(State), Pincode = VALUES(Pincode),
       IsPermanentSame = VALUES(IsPermanentSame), PermanentAddress = VALUES(PermanentAddress),
       UpdatedAt = UTC_TIMESTAMP()`,
    [
      studentId,
      d.firstName,
      d.middleName || null,
      d.lastName || null,
      d.dateOfBirth,
      d.gender,
      d.category,
      d.religion || null,
      d.nationality,
      d.bloodGroup || null,
      d.aadhaar || null,
      d.fatherName,
      d.fatherMobile,
      d.motherName,
      d.motherMobile,
      d.addressLine,
      d.country || 'India',
      d.city,
      d.state,
      d.pincode,
      same,
      pa,
    ]
  );
};

// ---------- education (10th, 12th, diploma) ----------
exports.listEducation = async (studentId) => {
  const [rows] = await (await conn()).query(
    `SELECT EduLevel AS level, BoardOrUniversity AS board, Institute AS institute,
            StreamOrBranch AS stream, RollNo AS rollNo, PassingYear AS passingYear, Percentage AS percentage
     FROM StudentEducation WHERE StudentId = ?`,
    [studentId]
  );
  return rows;
};

async function upsertEdu(studentId, level, d, tx) {
  await (await conn(tx)).query(
    `INSERT INTO StudentEducation
       (StudentId, EduLevel, BoardOrUniversity, Institute, StreamOrBranch, RollNo, PassingYear, Percentage)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       BoardOrUniversity = VALUES(BoardOrUniversity), Institute = VALUES(Institute),
       StreamOrBranch = VALUES(StreamOrBranch), RollNo = VALUES(RollNo),
       PassingYear = VALUES(PassingYear), Percentage = VALUES(Percentage),
       UpdatedAt = UTC_TIMESTAMP()`,
    [
      studentId,
      level,
      d.board,
      d.institute,
      d.stream || null,
      d.rollNo || null,
      d.passingYear,
      d.percentage,
    ]
  );
}

exports.saveEducation = async (studentId, { tenth, twelfth, diploma }) => {
  const tx = await beginTransaction();
  try {
    await upsertEdu(studentId, '10TH', tenth, tx);
    await upsertEdu(studentId, '12TH', twelfth, tx);
    if (diploma) {
      await upsertEdu(studentId, 'DIPLOMA', diploma, tx);
    } else {
      await tx.query(`DELETE FROM StudentEducation WHERE StudentId = ? AND EduLevel = 'DIPLOMA'`, [
        studentId,
      ]);
    }
    await tx.commit();
  } catch (e) {
    try { await tx.rollback(); } catch { }
    throw e;
  } finally {
    tx.release();
  }
};

// ---------- documents (photo) ----------
exports.getDocument = async (studentId, docType) => {
  const [rows] = await (await conn()).query(
    `SELECT StoredName, OriginalName, MimeType, SizeBytes, UploadedAt
     FROM StudentDocuments WHERE StudentId = ? AND DocType = ?`,
    [studentId, docType]
  );
  return rows[0];
};

// Returns the previous stored filename (so the caller can delete the old file)
exports.upsertDocument = async ({ studentId, docType, storedName, originalName, mimeType, sizeBytes }) => {
  const c = await conn();
  const [existing] = await c.query(
    `SELECT StoredName AS oldName FROM StudentDocuments WHERE StudentId = ? AND DocType = ?`,
    [studentId, docType]
  );
  if (existing.length) {
    await c.query(
      `UPDATE StudentDocuments
       SET StoredName = ?, OriginalName = ?, MimeType = ?, SizeBytes = ?, UploadedAt = UTC_TIMESTAMP()
       WHERE StudentId = ? AND DocType = ?`,
      [storedName, originalName, mimeType, sizeBytes, studentId, docType]
    );
    return existing[0].oldName;
  }
  await c.query(
    `INSERT INTO StudentDocuments (StudentId, DocType, StoredName, OriginalName, MimeType, SizeBytes)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [studentId, docType, storedName, originalName, mimeType, sizeBytes]
  );
  return null;
};
