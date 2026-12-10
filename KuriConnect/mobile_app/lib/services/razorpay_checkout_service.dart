import 'dart:async';
import 'package:flutter/services.dart';
import 'package:razorpay_flutter/razorpay_flutter.dart';

class RazorpayOrderPayload {
  final String keyId;
  final String orderId;
  final int amountPaise;
  final String currency;
  final String description;
  final String prefillName;
  final String prefillEmail;
  final String prefillContact;

  RazorpayOrderPayload({
    required this.keyId,
    required this.orderId,
    required this.amountPaise,
    required this.currency,
    required this.description,
    required this.prefillName,
    required this.prefillEmail,
    required this.prefillContact,
  });

  factory RazorpayOrderPayload.fromJson(Map<String, dynamic> json) {
    final prefill = (json['prefill'] as Map<String, dynamic>?) ?? {};
    return RazorpayOrderPayload(
      keyId: (json['keyId'] ?? '').toString(),
      orderId: (json['orderId'] ?? '').toString(),
      amountPaise: (json['amountPaise'] as num?)?.toInt() ?? 0,
      currency: (json['currency'] ?? 'INR').toString(),
      description: (json['description'] ?? 'KuriConnect Payment').toString(),
      prefillName: (prefill['name'] ?? '').toString(),
      prefillEmail: (prefill['email'] ?? '').toString(),
      prefillContact: (prefill['contact'] ?? '').toString(),
    );
  }
}

class RazorpaySuccessResult {
  final String orderId;
  final String paymentId;
  final String signature;

  RazorpaySuccessResult({
    required this.orderId,
    required this.paymentId,
    required this.signature,
  });
}

class RazorpayCancelledOrFailedException implements Exception {
  final String message;
  RazorpayCancelledOrFailedException(this.message);
  @override
  String toString() => message;
}

abstract class RazorpayGateway {
  Future<RazorpaySuccessResult> openCheckout(RazorpayOrderPayload order);
}

class DefaultRazorpayGateway implements RazorpayGateway {
  @override
  Future<RazorpaySuccessResult> openCheckout(RazorpayOrderPayload order) {
    final completer = Completer<RazorpaySuccessResult>();
    final razorpay = Razorpay();

    void cleanup() {
      razorpay.clear();
    }

    razorpay.on(Razorpay.EVENT_PAYMENT_SUCCESS, (PaymentSuccessResponse response) {
      cleanup();
      if (!completer.isCompleted) {
        completer.complete(
          RazorpaySuccessResult(
            orderId: response.orderId ?? order.orderId,
            paymentId: response.paymentId ?? '',
            signature: response.signature ?? '',
          ),
        );
      }
    });

    razorpay.on(Razorpay.EVENT_PAYMENT_ERROR, (PaymentFailureResponse response) {
      cleanup();
      if (!completer.isCompleted) {
        completer.completeError(
          RazorpayCancelledOrFailedException(
            response.message ?? 'Payment cancelled or failed (${response.code})',
          ),
        );
      }
    });

    razorpay.on(Razorpay.EVENT_EXTERNAL_WALLET, (ExternalWalletResponse response) {
      cleanup();
      if (!completer.isCompleted) {
        completer.completeError(
          RazorpayCancelledOrFailedException(
            'External wallet selected: ${response.walletName ?? 'Unknown'}',
          ),
        );
      }
    });

    final options = <String, dynamic>{
      'key': order.keyId,
      'amount': order.amountPaise,
      'currency': order.currency,
      'name': 'KuriConnect',
      'description': order.description,
      'order_id': order.orderId,
      'theme': {'color': '#166534'},
      'prefill': {
        'name': order.prefillName,
        'email': order.prefillEmail,
        'contact': order.prefillContact,
      },
    };

    try {
      razorpay.open(options);
    } on MissingPluginException {
      cleanup();
      if (!completer.isCompleted) {
        completer.completeError(
          RazorpayCancelledOrFailedException(
            'Razorpay native checkout is available on Android and iOS builds.',
          ),
        );
      }
    } catch (e) {
      cleanup();
      if (!completer.isCompleted) {
        completer.completeError(
          RazorpayCancelledOrFailedException(e.toString()),
        );
      }
    }

    return completer.future;
  }
}
