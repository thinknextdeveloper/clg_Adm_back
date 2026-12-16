const Razorpay = require('razorpay');
const crypto = require('crypto');
const httpError = require('../utils/httpError');

const configured = () =>
  process.env.PAYMENT_MODE === 'razorpay' &&
  !!process.env.RAZORPAY_KEY_ID &&
  !!process.env.RAZORPAY_KEY_SECRET;

// 'razorpay' | 'test' | 'off'  (sent to the frontend so it knows which flow to use)
const paymentMode = () => (configured() ? 'razorpay' : process.env.PAYMENT_MODE === 'test' ? 'test' : 'off');

let client;
function getClient() {
  if (!configured()) throw httpError(501, 'Online payment is not configured yet');
  if (!client) {
    client = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID,
      key_secret: process.env.RAZORPAY_KEY_SECRET,
    });
  }
  return client;
}

function safeEqual(a, b) {
  const x = Buffer.from(String(a || ''));
  const y = Buffer.from(String(b || ''));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

// Signature returned by the checkout window: HMAC_SHA256(order_id|payment_id, key_secret)
function checkoutSignatureValid(orderId, paymentId, signature) {
  const expected = crypto
    .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET || '')
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
  return safeEqual(expected, signature);
}

// Signature on webhook calls: HMAC_SHA256(raw body, webhook secret)
function webhookSignatureValid(rawBody, signature) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) return false;
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  return safeEqual(expected, signature);
}

module.exports = { paymentMode, getClient, checkoutSignatureValid, webhookSignatureValid };