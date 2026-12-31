const { conn } = require('./base');

exports.listTypes = async () => {
  const [rows] = await (await conn()).query(
    'SELECT ProgramTypeId AS id, Name AS name FROM ProgramTypes ORDER BY Name'
  );
  return rows;
};

exports.listPrograms = async (programTypeId) => {
  const [rows] = await (await conn()).query(
    'SELECT ProgramId AS id, Name AS name FROM Programs WHERE ProgramTypeId = ? AND IsActive = 1 ORDER BY Name',
    [programTypeId]
  );
  return rows;
};

exports.listSpecializations = async (programId) => {
  const [rows] = await (await conn()).query(
    'SELECT SpecializationId AS id, Name AS name FROM Specializations WHERE ProgramId = ? AND IsActive = 1 ORDER BY Name',
    [programId]
  );
  return rows;
};

exports.programExists = async (programId) => {
  const [rows] = await (await conn()).query(
    'SELECT 1 AS x FROM Programs WHERE ProgramId = ? AND IsActive = 1',
    [programId]
  );
  return rows.length > 0;
};

exports.specializationBelongs = async (specializationId, programId) => {
  const [rows] = await (await conn()).query(
    'SELECT 1 AS x FROM Specializations WHERE SpecializationId = ? AND ProgramId = ? AND IsActive = 1',
    [specializationId, programId]
  );
  return rows.length > 0;
};
