import * as razorpayService from '../services/razorpayService.js';

export async function createOrder(req, res) {
  const order = await razorpayService.createRazorpayOrder(req.user, req.body);
  res.status(201).json({
    success: true,
    data: order,
  });
}

export async function verifyPayment(req, res) {
  const result = await razorpayService.verifyAndFulfillRazorpayPayment(
    req.user,
    req.body,
    req
  );
  res.status(200).json({
    success: true,
    message: result.idempotentReplay
      ? 'Payment already verified'
      : 'Razorpay payment verified and fulfilled',
    data: result,
  });
}

export async function listHostPayments(req, res) {
  const payments = await razorpayService.listHostPayments(req.user._id);
  res.status(200).json({ success: true, data: { payments } });
}

export async function listAdminPayments(_req, res) {
  const payments = await razorpayService.listAllPaymentsAdmin();
  res.status(200).json({ success: true, data: { payments } });
}

export async function updateAdminPayment(req, res) {
  const payment = await razorpayService.updatePaymentAdmin(
    req.params.paymentId,
    req.body,
    req.user,
    req
  );
  res.status(200).json({
    success: true,
    message: 'Payment transaction updated',
    data: { payment },
  });
}

export async function razorpayWebhook(req, res) {
  const rawBody = req.rawBody || Buffer.from(JSON.stringify(req.body || {}), 'utf8');
  const signature = req.headers['x-razorpay-signature'] || '';
  const result = await razorpayService.handleRazorpayWebhook(rawBody, signature);
  res.status(200).json({ success: true, data: result });
}
