export const PAYMENT_WINDOW_MS = 30_000;

export function getExpiredPaymentFilter(now = new Date()) {
  const legacyExpiry = new Date(now.getTime() - PAYMENT_WINDOW_MS);
  return {
    $or: [
      { paymentExpiresAt: { $lte: now } },
      {
        paymentExpiresAt: { $exists: false },
        createdAt: { $lte: legacyExpiry },
      },
    ],
  };
}

export function isPaymentWindowExpired(booking, now = new Date()) {
  const expiresAt = booking.paymentExpiresAt
    ? new Date(booking.paymentExpiresAt)
    : new Date(new Date(booking.createdAt).getTime() + PAYMENT_WINDOW_MS);
  return expiresAt.getTime() <= now.getTime();
}
