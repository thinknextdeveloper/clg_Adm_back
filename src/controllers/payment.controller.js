// const crypto = require('crypto');
// const { sql, getPool } = require('../models/base');
// const PaymentModel = require('../models/payment.model');
// const ApplicationModel = require('../models/application.model');
// const httpError = require('../utils/httpError');
// const rz = require('../services/razorpay');
// const { buildOverview } = require('./student.controller');

// const h = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// const CHECKOUT_NAME = 'College Admissions'; // shown in the Razorpay window, change to your college name
// const ORDER_RX = /^order_[A-Za-z0-9]{10,30}$/;
// const PAYMENT_RX = /^pay_[A-Za-z0-9]{10,30}$/;

// // Application fee: everything filled, still a draft, fee configured
// async function readyToPay(student) {
//   const ov = await buildOverview(student);
//   if (!ov.application) throw httpError(400, 'Start your application first');
//   if (ov.application.status !== 'Draft') throw httpError(409, 'Application already submitted');

//   const missing = [];
//   if (!ov.steps.personal) missing.push('personal details');
//   if (!ov.steps.education) missing.push('education details');
//   if (!ov.steps.photo) missing.push('photo');
//   if (!ov.steps.documents) missing.push('required documents');
//   if (missing.length) throw httpError(400, `Complete your ${missing.join(', ')} before payment`);
//   if (!(ov.fees.payableNow > 0)) throw httpError(400, 'Fee structure is not configured for your course yet');
//   return ov;
// }

// // Pending amount: the application fee is already paid, the student now pays what is left
// async function readyToPayPending(student) {
//   const ov = await buildOverview(student);
//   if (!ov.application) throw httpError(400, 'Start your application first');
//   if (!ov.steps.payment) throw httpError(409, 'Pay the application fee first');
//   if (!(ov.fees.pendingAmount > 0)) throw httpError(400, 'There is no pending amount');
//   return ov;
// }

// // Confirms the payment with Razorpay, then marks it Paid and (if still a draft) submits the application.
// // Safe to call more than once (browser verify + webhook).
// async function finalizeOrder(pay, gatewayPaymentId) {
//   if (pay.status === 'Paid') return;

//   const client = rz.getClient();
//   let p = await client.payments.fetch(gatewayPaymentId);
//   if (p.order_id !== pay.gatewayOrderId) throw httpError(400, 'Payment does not match this order');
//   if (p.status === 'authorized') {
//     p = await client.payments.capture(gatewayPaymentId, p.amount, p.currency);
//   }
//   if (p.status !== 'captured') throw httpError(402, 'Payment was not completed');
//   if (p.currency !== 'INR' || p.amount !== Math.round(Number(pay.amount) * 100)) {
//     throw httpError(400, 'Payment amount does not match');
//   }

//   const pool = await getPool();
//   const tx = new sql.Transaction(pool);
//   await tx.begin();
//   try {
//     const changed = await PaymentModel.markPaid(
//       {
//         paymentId: pay.paymentId,
//         gatewayPaymentId,
//         method: String(p.method || 'razorpay').toUpperCase(),
//       },
//       tx
//     );
//     // false = application already submitted (for example a pending-amount payment), that is fine
//     if (changed) await ApplicationModel.markSubmitted(pay.applicationId, tx);
//     await tx.commit();
//   } catch (e) {
//     try { await tx.rollback(); } catch {}
//     throw e;
//   }
// }

// // Step 1: the browser asks for an order, the server decides the amount.
// // body { pending: true } = pay the remaining pending amount, otherwise the application fee.
// exports.createOrder = h(async (req, res) => {
//   const pending = req.body?.pending === true;
//   const ov = pending ? await readyToPayPending(req.student) : await readyToPay(req.student);
//   const applicationId = ov.application.applicationId;
//   const payable = pending ? ov.fees.pendingAmount : ov.fees.payableNow; // always from the server
//   const amountPaise = Math.round(payable * 100);
//   const receipt = `APP${applicationId}-${crypto.randomBytes(4).toString('hex')}`;

//   let order;
//   try {
//     order = await rz.getClient().orders.create({
//       amount: amountPaise,
//       currency: 'INR',
//       receipt,
//       notes: {
//         applicationNo: String(ov.application.applicationNo),
//         studentId: String(req.student.StudentId),
//         type: pending ? 'pending' : 'application',
//       },
//     });
//   } catch (e) {
//     console.error('Razorpay order failed:', e?.error?.description || e.message);
//     throw httpError(502, 'Could not start the payment. Please try again.');
//   }

//   await PaymentModel.expirePending(applicationId);
//   await PaymentModel.createPending({
//     applicationId,
//     amount: payable,
//     receipt,
//     orderId: order.id,
//   });

//   res.json({
//     orderId: order.id,
//     amount: order.amount,
//     currency: order.currency,
//     keyId: process.env.RAZORPAY_KEY_ID, // public key id only, never the secret
//     name: CHECKOUT_NAME,
//     description: `${pending ? 'Pending fee' : 'Application fee'} - ${ov.application.applicationNo}`,
//     prefill: { name: ov.student.name, email: ov.student.email, contact: ov.student.mobile || '' },
//   });
// });

// // Step 2: after the student pays, the browser sends the three values from Razorpay
// exports.verify = h(async (req, res) => {
//   const {
//     razorpay_order_id: orderId,
//     razorpay_payment_id: paymentId,
//     razorpay_signature: signature,
//   } = req.body || {};

//   if (!ORDER_RX.test(String(orderId)) || !PAYMENT_RX.test(String(paymentId)) || !signature) {
//     throw httpError(400, 'Invalid payment details');
//   }
//   rz.getClient(); // throws if payments are not configured
//   if (!rz.checkoutSignatureValid(orderId, paymentId, signature)) {
//     throw httpError(400, 'Payment verification failed');
//   }

//   const pay = await PaymentModel.findByOrderId(orderId);
//   if (!pay || pay.studentId !== req.student.StudentId) throw httpError(404, 'Payment not found');

//   await finalizeOrder(pay, paymentId);
//   res.json(await buildOverview(req.student));
// });

// // Backup: Razorpay calls this even if the student closes the browser right after paying
// exports.webhook = async (req, res) => {
//   try {
//     if (!rz.webhookSignatureValid(req.body, req.get('x-razorpay-signature'))) {
//       return res.status(400).json({ message: 'Invalid signature' });
//     }
//     const event = JSON.parse(req.body.toString('utf8'));
//     if (event.event === 'payment.captured' || event.event === 'order.paid') {
//       const payment = event.payload?.payment?.entity;
//       if (payment?.order_id && payment?.id) {
//         const pay = await PaymentModel.findByOrderId(payment.order_id);
//         if (pay) await finalizeOrder(pay, payment.id);
//       }
//     }
//     res.json({ received: true });
//   } catch (e) {
//     console.error('Razorpay webhook error:', e.message);
//     // our own validation errors will never succeed on retry, so tell Razorpay to stop
//     res.status(e.expose ? 200 : 500).json({ received: false });
//   }
// };
const crypto = require('crypto');
const { sql, getPool } = require('../models/base');
const PaymentModel = require('../models/payment.model');
const ApplicationModel = require('../models/application.model');
const httpError = require('../utils/httpError');
const rz = require('../services/razorpay');
const { buildOverview } = require('./student.controller');

const h = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const CHECKOUT_NAME = 'College Admissions'; // shown in the Razorpay window, change to your college name
const ORDER_RX = /^order_[A-Za-z0-9]{10,30}$/;
const PAYMENT_RX = /^pay_[A-Za-z0-9]{10,30}$/;

// Application fee: everything filled, still a draft, fee configured
async function readyToPay(student) {
  const ov = await buildOverview(student);
  if (!ov.application) throw httpError(400, 'Start your application first');
  if (ov.application.status !== 'Draft') throw httpError(409, 'Application already submitted');

  const missing = [];
  if (!ov.steps.personal) missing.push('personal details');
  if (!ov.steps.education) missing.push('education details');
  if (!ov.steps.photo) missing.push('photo');
  if (!ov.steps.documents) missing.push('required documents');
  if (missing.length) throw httpError(400, `Complete your ${missing.join(', ')} before payment`);
  if (!(ov.fees.payableNow > 0)) throw httpError(400, 'Fee structure is not configured for your course yet');
  return ov;
}

// Pending amount: the application fee is already paid, the student now pays what is left
async function readyToPayPending(student) {
  const ov = await buildOverview(student);
  if (!ov.application) throw httpError(400, 'Start your application first');
  if (!ov.steps.payment) throw httpError(409, 'Pay the application fee first');
  if (!(ov.fees.pendingAmount > 0)) throw httpError(400, 'There is no pending amount');
  return ov;
}

// Confirms the payment with Razorpay, then marks it Paid and (if still a draft) submits the application.
// Safe to call more than once (browser verify + webhook).
async function finalizeOrder(pay, gatewayPaymentId) {
  if (pay.status === 'Paid') return;

  const client = rz.getClient();
  let p = await client.payments.fetch(gatewayPaymentId);
  if (p.order_id !== pay.gatewayOrderId) throw httpError(400, 'Payment does not match this order');
  if (p.status === 'authorized') {
    p = await client.payments.capture(gatewayPaymentId, p.amount, p.currency);
  }
  if (p.status !== 'captured') throw httpError(402, 'Payment was not completed');
  if (p.currency !== 'INR' || p.amount !== Math.round(Number(pay.amount) * 100)) {
    throw httpError(400, 'Payment amount does not match');
  }

  const pool = await getPool();
  const tx = new sql.Transaction(pool);
  await tx.begin();
  try {
    const changed = await PaymentModel.markPaid(
      {
        paymentId: pay.paymentId,
        gatewayPaymentId,
        method: String(p.method || 'razorpay').toUpperCase(),
      },
      tx
    );
    // false = application already submitted (for example a pending-amount payment), that is fine
    if (changed) await ApplicationModel.markSubmitted(pay.applicationId, tx);
    await tx.commit();
  } catch (e) {
    try { await tx.rollback(); } catch {}
    throw e;
  }
}

// Step 1: the browser asks for an order, the server decides the amount.
// body { pending: true } = pay the remaining pending amount, otherwise the application fee.
exports.createOrder = h(async (req, res) => {
  const pending = req.body?.pending === true;
  const ov = pending ? await readyToPayPending(req.student) : await readyToPay(req.student);
  const applicationId = ov.application.applicationId;
  // Minimum and maximum come from the server. The student may choose any amount in between.
  const min = pending ? Math.min(1, ov.fees.pendingAmount) : ov.fees.payableNow;
  const max = pending ? ov.fees.pendingAmount : ov.fees.total;
  let payable = pending ? ov.fees.pendingAmount : ov.fees.payableNow; // default
  if (req.body?.amount != null) {
    const a = Number(req.body.amount);
    if (!Number.isFinite(a) || a <= 0 || Math.round(a * 100) / 100 !== a) {
      throw httpError(400, 'Enter a valid amount');
    }
    if (a < min || a > max) {
      throw httpError(400, `Amount must be between Rs ${min} and Rs ${max}`);
    }
    payable = a;
  }
  const amountPaise = Math.round(payable * 100);
  const receipt = `APP${applicationId}-${crypto.randomBytes(4).toString('hex')}`;

  let order;
  try {
    order = await rz.getClient().orders.create({
      amount: amountPaise,
      currency: 'INR',
      receipt,
      notes: {
        applicationNo: String(ov.application.applicationNo),
        studentId: String(req.student.StudentId),
        type: pending ? 'pending' : 'application',
      },
    });
  } catch (e) {
    console.error('Razorpay order failed:', e?.error?.description || e.message);
    throw httpError(502, 'Could not start the payment. Please try again.');
  }

  await PaymentModel.expirePending(applicationId);
  await PaymentModel.createPending({
    applicationId,
    amount: payable,
    receipt,
    orderId: order.id,
  });

  res.json({
    orderId: order.id,
    amount: order.amount,
    currency: order.currency,
    keyId: process.env.RAZORPAY_KEY_ID, // public key id only, never the secret
    name: CHECKOUT_NAME,
    description: `${pending ? 'Pending fee' : 'Application fee'} - ${ov.application.applicationNo}`,
    prefill: { name: ov.student.name, email: ov.student.email, contact: ov.student.mobile || '' },
  });
});

// Step 2: after the student pays, the browser sends the three values from Razorpay
exports.verify = h(async (req, res) => {
  const {
    razorpay_order_id: orderId,
    razorpay_payment_id: paymentId,
    razorpay_signature: signature,
  } = req.body || {};

  if (!ORDER_RX.test(String(orderId)) || !PAYMENT_RX.test(String(paymentId)) || !signature) {
    throw httpError(400, 'Invalid payment details');
  }
  rz.getClient(); // throws if payments are not configured
  if (!rz.checkoutSignatureValid(orderId, paymentId, signature)) {
    throw httpError(400, 'Payment verification failed');
  }

  const pay = await PaymentModel.findByOrderId(orderId);
  if (!pay || pay.studentId !== req.student.StudentId) throw httpError(404, 'Payment not found');

  await finalizeOrder(pay, paymentId);
  res.json(await buildOverview(req.student));
});

// Safety net for the student: checks this student's open orders with Razorpay and finishes
// any payment that was captured but never confirmed (works on localhost, no webhook needed).
exports.sync = h(async (req, res) => {
  const client = rz.getClient();
  const open = await PaymentModel.listOpenOrders(req.student.StudentId);
  for (const pay of open) {
    try {
      const list = await client.orders.fetchPayments(pay.gatewayOrderId);
      const done = (list.items || []).find((i) => i.status === 'captured' || i.status === 'authorized');
      if (done) await finalizeOrder(pay, done.id);
    } catch (e) {
      console.error('Payment sync failed:', e?.error?.description || e.message);
    }
  }
  res.json(await buildOverview(req.student));
});

// Backup: Razorpay calls this even if the student closes the browser right after paying
exports.webhook = async (req, res) => {
  try {
    if (!rz.webhookSignatureValid(req.body, req.get('x-razorpay-signature'))) {
      return res.status(400).json({ message: 'Invalid signature' });
    }
    const event = JSON.parse(req.body.toString('utf8'));
    if (event.event === 'payment.captured' || event.event === 'order.paid') {
      const payment = event.payload?.payment?.entity;
      if (payment?.order_id && payment?.id) {
        const pay = await PaymentModel.findByOrderId(payment.order_id);
        if (pay) await finalizeOrder(pay, payment.id);
      }
    }
    res.json({ received: true });
  } catch (e) {
    console.error('Razorpay webhook error:', e.message);
    // our own validation errors will never succeed on retry, so tell Razorpay to stop
    res.status(e.expose ? 200 : 500).json({ received: false });
  }
};