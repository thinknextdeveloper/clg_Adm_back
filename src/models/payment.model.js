const { conn } = require('./base');

exports.listByApplication = async (applicationId) => {
  const [rows] = await (await conn()).query(
    `SELECT PaymentId AS paymentId, Amount AS amount, Status AS status, Method AS method,
            TransactionRef AS transactionRef, PaidAt AS paidAt
     FROM Payments WHERE ApplicationId = ? ORDER BY PaymentId DESC`,
    [applicationId]
  );
  return rows;
};

// Test mode
exports.recordPaid = async ({ applicationId, amount, method, transactionRef }, tx) => {
  await (await conn(tx)).query(
    `INSERT INTO Payments (ApplicationId, Amount, Status, Method, TransactionRef, PaidAt)
     VALUES (?, ?, 'Paid', ?, ?, UTC_TIMESTAMP())`,
    [applicationId, amount, method, transactionRef]
  );
};

exports.expirePending = async (applicationId, minutes = 30, tx = null) => {
  const [res] = await (await conn(tx)).query(
    `UPDATE Payments SET Status = 'Expired'
     WHERE ApplicationId = ? AND Status = 'Pending'
       AND CreatedAt < DATE_SUB(UTC_TIMESTAMP(), INTERVAL ? MINUTE)`,
    [applicationId, minutes]
  );
  return res.affectedRows;
};

exports.createPending = async ({ applicationId, amount, receipt, orderId }, tx) => {
  const [res] = await (await conn(tx)).query(
    `INSERT INTO Payments (ApplicationId, Amount, Status, Method, TransactionRef, Receipt, GatewayOrderId)
     VALUES (?, ?, 'Pending', 'RAZORPAY', ?, ?, ?)`,
    [applicationId, amount, orderId, receipt, orderId]
  );
  return res.insertId;
};

exports.findByOrderId = async (orderId) => {
  const [rows] = await (await conn()).query(
    `SELECT p.PaymentId AS paymentId, p.ApplicationId AS applicationId, a.StudentId AS studentId,
            p.Amount AS amount, p.Status AS status, p.GatewayOrderId AS gatewayOrderId
     FROM Payments p
     JOIN AdmissionApplications a ON a.ApplicationId = p.ApplicationId
     WHERE p.GatewayOrderId = ?`,
    [orderId]
  );
  return rows[0] || null;
};

exports.listOpenOrders = async (studentId) => {
  const [rows] = await (await conn()).query(
    `SELECT p.PaymentId AS paymentId, p.ApplicationId AS applicationId, a.StudentId AS studentId,
            p.Amount AS amount, p.Status AS status, p.GatewayOrderId AS gatewayOrderId
     FROM Payments p
     JOIN AdmissionApplications a ON a.ApplicationId = p.ApplicationId
     WHERE a.StudentId = ? AND p.Status IN ('Pending', 'Expired') AND p.GatewayOrderId IS NOT NULL
     ORDER BY p.PaymentId DESC
     LIMIT 10`,
    [studentId]
  );
  return rows;
};

exports.markPaid = async ({ paymentId, gatewayPaymentId, method }, tx) => {
  const [res] = await (await conn(tx)).query(
    `UPDATE Payments
     SET Status = 'Paid', Method = ?, GatewayPaymentId = ?, TransactionRef = ?, PaidAt = UTC_TIMESTAMP()
     WHERE PaymentId = ? AND Status <> 'Paid'`,
    [method, gatewayPaymentId, gatewayPaymentId, paymentId]
  );
  return res.affectedRows > 0;
};
