const { conn } = require('./base');

exports.listForProgram = async (programId, sessionId) => {
  const [rows] = await (await conn()).query(
    `SELECT FeeHead AS feeHead, Amount AS amount, IsPayableNow AS payableNow
     FROM FeeStructure
     WHERE ProgramId = ? AND SessionId = ?
     ORDER BY SortOrder, FeeStructureId`,
    [programId, sessionId]
  );
  return rows;
};
