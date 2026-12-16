// const { sql, request } = require('./base');

// exports.listByApplication = async (applicationId) => {
//   const r = await (await request()).input('a', sql.Int, applicationId).query(
//     `SELECT PaymentId AS paymentId, Amount AS amount, Status AS status, Method AS method,
//             TransactionRef AS transactionRef, PaidAt AS paidAt
//      FROM Payments WHERE ApplicationId = @a ORDER BY PaymentId DESC`
//   );
//   return r.recordset;
// };

// // Test mode
// exports.recordPaid = async ({ applicationId, amount, method, transactionRef }, tx) => {
//   await (await request(tx))
//     .input('a', sql.Int, applicationId)
//     .input('m', sql.Decimal(10, 2), amount)
//     .input('me', sql.VarChar, method)
//     .input('t', sql.VarChar, transactionRef)
//     .query(`INSERT INTO Payments (ApplicationId, Amount, Status, Method, TransactionRef, PaidAt)
//             VALUES (@a, @m, 'Paid', @me, @t, SYSUTCDATETIME())`);
// };

// // Old unpaid Razorpay orders become Expired so they never show as live
// exports.expirePending = async (applicationId, minutes = 30, tx = null) => {
//   const r = await (await request(tx))
//     .input('a', sql.Int, applicationId)
//     .input('mins', sql.Int, minutes)
//     .query(`UPDATE Payments SET Status = 'Expired'
//              WHERE ApplicationId = @a AND Status = 'Pending'
//                AND CreatedAt < DATEADD(MINUTE, -@mins, SYSUTCDATETIME())`);
//   return r.rowsAffected[0];
// };

// // Saves the Razorpay order before the student pays
// exports.createPending = async ({ applicationId, amount, receipt, orderId }, tx) => {
//   const r = await (await request(tx))
//     .input('a', sql.Int, applicationId)
//     .input('m', sql.Decimal(10, 2), amount)
//     .input('rc', sql.VarChar, receipt)
//     .input('o', sql.VarChar, orderId)
//     .query(`INSERT INTO Payments (ApplicationId, Amount, Status, Method, TransactionRef, Receipt, GatewayOrderId)
//             OUTPUT INSERTED.PaymentId AS paymentId
//             VALUES (@a, @m, 'Pending', 'RAZORPAY', @o, @rc, @o)`);
//   return r.recordset[0].paymentId;
// };

// // Used by verify + webhook. studentId comes from the application.
// exports.findByOrderId = async (orderId) => {
//   const r = await (await request()).input('o', sql.VarChar, orderId).query(
//     `SELECT p.PaymentId AS paymentId, p.ApplicationId AS applicationId, a.StudentId AS studentId,
//             p.Amount AS amount, p.Status AS status, p.GatewayOrderId AS gatewayOrderId
//      FROM Payments p
//      JOIN Applications a ON a.ApplicationId = p.ApplicationId
//      WHERE p.GatewayOrderId = @o`
//   );
//   return r.recordset[0] || null;
// };

// // true = this call marked it Paid, false = it was already Paid
// exports.markPaid = async ({ paymentId, gatewayPaymentId, method }, tx) => {
//   const r = await (await request(tx))
//     .input('id', sql.Int, paymentId)
//     .input('gp', sql.VarChar, gatewayPaymentId)
//     .input('me', sql.VarChar, method)
//     .query(`UPDATE Payments
//                SET Status = 'Paid', Method = @me, GatewayPaymentId = @gp,
//                    TransactionRef = @gp, PaidAt = SYSUTCDATETIME()
//              WHERE PaymentId = @id AND Status <> 'Paid'`);
//   return r.rowsAffected[0] > 0;
// };




//////
// const { sql, request } = require('./base');

// exports.listByApplication = async (applicationId) => {
//   const r = await (await request()).input('a', sql.Int, applicationId).query(
//     `SELECT PaymentId AS paymentId, Amount AS amount, Status AS status, Method AS method,
//             TransactionRef AS transactionRef, PaidAt AS paidAt
//      FROM Payments WHERE ApplicationId = @a ORDER BY PaymentId DESC`
//   );
//   return r.recordset;
// };

// // Test mode
// exports.recordPaid = async ({ applicationId, amount, method, transactionRef }, tx) => {
//   await (await request(tx))
//     .input('a', sql.Int, applicationId)
//     .input('m', sql.Decimal(10, 2), amount)
//     .input('me', sql.VarChar, method)
//     .input('t', sql.VarChar, transactionRef)
//     .query(`INSERT INTO Payments (ApplicationId, Amount, Status, Method, TransactionRef, PaidAt)
//             VALUES (@a, @m, 'Paid', @me, @t, SYSUTCDATETIME())`);
// };

// // Old unpaid Razorpay orders become Expired so they never show as live
// exports.expirePending = async (applicationId, minutes = 30, tx = null) => {
//   const r = await (await request(tx))
//     .input('a', sql.Int, applicationId)
//     .input('mins', sql.Int, minutes)
//     .query(`UPDATE Payments SET Status = 'Expired'
//              WHERE ApplicationId = @a AND Status = 'Pending'
//                AND CreatedAt < DATEADD(MINUTE, -@mins, SYSUTCDATETIME())`);
//   return r.rowsAffected[0];
// };

// // Saves the Razorpay order before the student pays
// exports.createPending = async ({ applicationId, amount, receipt, orderId }, tx) => {
//   const r = await (await request(tx))
//     .input('a', sql.Int, applicationId)
//     .input('m', sql.Decimal(10, 2), amount)
//     .input('rc', sql.VarChar, receipt)
//     .input('o', sql.VarChar, orderId)
//     .query(`INSERT INTO Payments (ApplicationId, Amount, Status, Method, TransactionRef, Receipt, GatewayOrderId)
//             OUTPUT INSERTED.PaymentId AS paymentId
//             VALUES (@a, @m, 'Pending', 'RAZORPAY', @o, @rc, @o)`);
//   return r.recordset[0].paymentId;
// };

// // Used by verify + webhook. studentId comes from the application.
// exports.findByOrderId = async (orderId) => {
//   const r = await (await request()).input('o', sql.VarChar, orderId).query(
//     `SELECT p.PaymentId AS paymentId, p.ApplicationId AS applicationId, a.StudentId AS studentId,
//             p.Amount AS amount, p.Status AS status, p.GatewayOrderId AS gatewayOrderId
//      FROM Payments p
//      JOIN Applications a ON a.ApplicationId = p.ApplicationId
//      WHERE p.GatewayOrderId = @o`
//   );
//   return r.recordset[0] || null;
// };

// // Razorpay orders of this student that are not Paid yet (used by the sync safety net)
// exports.listOpenOrders = async (studentId) => {
//   const r = await (await request()).input('s', sql.Int, studentId).query(
//     `SELECT TOP 10 p.PaymentId AS paymentId, p.ApplicationId AS applicationId, a.StudentId AS studentId,
//             p.Amount AS amount, p.Status AS status, p.GatewayOrderId AS gatewayOrderId
//      FROM Payments p
//      JOIN Applications a ON a.ApplicationId = p.ApplicationId
//      WHERE a.StudentId = @s AND p.Status IN ('Pending', 'Expired') AND p.GatewayOrderId IS NOT NULL
//      ORDER BY p.PaymentId DESC`
//   );
//   return r.recordset;
// };

// // true = this call marked it Paid, false = it was already Paid
// exports.markPaid = async ({ paymentId, gatewayPaymentId, method }, tx) => {
//   const r = await (await request(tx))
//     .input('id', sql.Int, paymentId)
//     .input('gp', sql.VarChar, gatewayPaymentId)
//     .input('me', sql.VarChar, method)
//     .query(`UPDATE Payments
//                SET Status = 'Paid', Method = @me, GatewayPaymentId = @gp,
//                    TransactionRef = @gp, PaidAt = SYSUTCDATETIME()
//              WHERE PaymentId = @id AND Status <> 'Paid'`);
//   return r.rowsAffected[0] > 0;
// };


const { sql, request } = require('./base');

exports.listByApplication = async (applicationId) => {
  const r = await (await request()).input('a', sql.Int, applicationId).query(
    `SELECT PaymentId AS paymentId, Amount AS amount, Status AS status, Method AS method,
            TransactionRef AS transactionRef, PaidAt AS paidAt
     FROM dbo.Payments WHERE ApplicationId = @a ORDER BY PaymentId DESC`
  );
  return r.recordset;
};

// Test mode
exports.recordPaid = async ({ applicationId, amount, method, transactionRef }, tx) => {
  await (await request(tx))
    .input('a', sql.Int, applicationId)
    .input('m', sql.Decimal(10, 2), amount)
    .input('me', sql.VarChar, method)
    .input('t', sql.VarChar, transactionRef)
    .query(`INSERT INTO dbo.Payments (ApplicationId, Amount, Status, Method, TransactionRef, PaidAt)
            VALUES (@a, @m, 'Paid', @me, @t, SYSUTCDATETIME())`);
};

exports.expirePending = async (applicationId, minutes = 30, tx = null) => {
  const r = await (await request(tx))
    .input('a', sql.Int, applicationId)
    .input('mins', sql.Int, minutes)
    .query(`UPDATE dbo.Payments SET Status = 'Expired'
             WHERE ApplicationId = @a AND Status = 'Pending'
               AND CreatedAt < DATEADD(MINUTE, -@mins, SYSUTCDATETIME())`);
  return r.rowsAffected[0];
};

exports.createPending = async ({ applicationId, amount, receipt, orderId }, tx) => {
  const r = await (await request(tx))
    .input('a', sql.Int, applicationId)
    .input('m', sql.Decimal(10, 2), amount)
    .input('rc', sql.VarChar, receipt)
    .input('o', sql.VarChar, orderId)
    .query(`INSERT INTO dbo.Payments (ApplicationId, Amount, Status, Method, TransactionRef, Receipt, GatewayOrderId)
            OUTPUT INSERTED.PaymentId AS paymentId
            VALUES (@a, @m, 'Pending', 'RAZORPAY', @o, @rc, @o)`);
  return r.recordset[0].paymentId;
};

exports.findByOrderId = async (orderId) => {
  const r = await (await request()).input('o', sql.VarChar, orderId).query(
    `SELECT p.PaymentId AS paymentId, p.ApplicationId AS applicationId, a.StudentId AS studentId,
            p.Amount AS amount, p.Status AS status, p.GatewayOrderId AS gatewayOrderId
     FROM dbo.Payments p
     JOIN dbo.AdmissionApplications a ON a.ApplicationId = p.ApplicationId
     WHERE p.GatewayOrderId = @o`
  );
  return r.recordset[0] || null;
};

exports.listOpenOrders = async (studentId) => {
  const r = await (await request()).input('s', sql.Int, studentId).query(
    `SELECT TOP 10 p.PaymentId AS paymentId, p.ApplicationId AS applicationId, a.StudentId AS studentId,
            p.Amount AS amount, p.Status AS status, p.GatewayOrderId AS gatewayOrderId
     FROM dbo.Payments p
     JOIN dbo.AdmissionApplications a ON a.ApplicationId = p.ApplicationId
     WHERE a.StudentId = @s AND p.Status IN ('Pending', 'Expired') AND p.GatewayOrderId IS NOT NULL
     ORDER BY p.PaymentId DESC`
  );
  return r.recordset;
};

exports.markPaid = async ({ paymentId, gatewayPaymentId, method }, tx) => {
  const r = await (await request(tx))
    .input('id', sql.Int, paymentId)
    .input('gp', sql.VarChar, gatewayPaymentId)
    .input('me', sql.VarChar, method)
    .query(`UPDATE dbo.Payments
               SET Status = 'Paid', Method = @me, GatewayPaymentId = @gp,
                   TransactionRef = @gp, PaidAt = SYSUTCDATETIME()
             WHERE PaymentId = @id AND Status <> 'Paid'`);
  return r.rowsAffected[0] > 0;
};