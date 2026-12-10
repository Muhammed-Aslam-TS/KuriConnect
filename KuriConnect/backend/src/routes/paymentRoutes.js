import { Router } from 'express';
import * as paymentController from '../controllers/paymentController.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

// Verified via Razorpay x-razorpay-signature HMAC-SHA256 over raw body
router.post('/razorpay/webhook', asyncHandler(paymentController.razorpayWebhook));

export default router;
