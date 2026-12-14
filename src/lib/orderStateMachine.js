export const ORDER_STATUSES = Object.freeze({
  AWAITING_PAYMENT: "awaiting_payment",
  PENDING: "pending",
  CONFIRMED: "confirmed",
  PROCESSING: "processing",
  SHIPPED: "shipped",
  DELIVERED: "delivered",
  CANCELLED: "cancelled",
  EXPIRED: "expired",
  RETURN_REQUESTED: "return_requested",
  RETURNED: "returned",
});

export const ORDER_STATUS_LIST = Object.freeze([
  ORDER_STATUSES.AWAITING_PAYMENT,
  ORDER_STATUSES.PENDING,
  ORDER_STATUSES.CONFIRMED,
  ORDER_STATUSES.PROCESSING,
  ORDER_STATUSES.SHIPPED,
  ORDER_STATUSES.DELIVERED,
  ORDER_STATUSES.CANCELLED,
  ORDER_STATUSES.EXPIRED,
  ORDER_STATUSES.RETURN_REQUESTED,
  ORDER_STATUSES.RETURNED,
]);

export const ORDER_STATUS_LABELS = Object.freeze({
  awaiting_payment: "Awaiting Payment",
  pending: "Pending",
  confirmed: "Confirmed",
  processing: "Processing",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
  expired: "Expired",
  return_requested: "Return Requested",
  returned: "Returned",
});

export const PAYMENT_STATUSES = Object.freeze({
  UNPAID: "unpaid",
  AWAITING_VERIFICATION: "awaiting_verification",
  PARTIAL: "partial",
  PAID: "paid",
  REJECTED: "rejected",
  FAILED: "failed",
  OVERPAID: "overpaid",
  COD_PENDING: "cod_pending",
  COD_COLLECTED: "cod_collected",
  PENDING: "pending",
  REFUNDED: "refunded",
  PARTIAL_REFUND: "partial_refund",
});

export const PAYMENT_STATUS_LIST = Object.freeze([
  PAYMENT_STATUSES.UNPAID,
  PAYMENT_STATUSES.AWAITING_VERIFICATION,
  PAYMENT_STATUSES.PARTIAL,
  PAYMENT_STATUSES.PAID,
  PAYMENT_STATUSES.REJECTED,
  PAYMENT_STATUSES.FAILED,
  PAYMENT_STATUSES.OVERPAID,
  PAYMENT_STATUSES.COD_PENDING,
  PAYMENT_STATUSES.COD_COLLECTED,
]);

export const PAYMENT_STATUS_LABELS = Object.freeze({
  unpaid: "Unpaid",
  awaiting_verification: "Awaiting Verification",
  partial: "Partial",
  paid: "Paid",
  rejected: "Rejected",
  failed: "Failed",
  overpaid: "Overpaid",
  cod_pending: "COD Pending",
  cod_collected: "COD Collected",
  pending: "Pending",
  refunded: "Refunded",
  partial_refund: "Partial Refund",
});

export const PAYMENT_METHODS = Object.freeze(["cod", "bkash", "nagad", "rocket", "sslcommerz"]);
export const MANUAL_PAYMENT_METHODS = Object.freeze(["bkash", "nagad", "rocket"]);

export const ORDER_STATUS_TRANSITIONS = Object.freeze({
  awaiting_payment: ["pending", "confirmed", "cancelled", "expired"],
  pending: ["confirmed", "processing", "cancelled", "expired"],
  confirmed: ["processing", "shipped", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered", "returned"],
  delivered: ["return_requested", "returned"],
  return_requested: ["delivered", "returned"],
  cancelled: [],
  expired: [],
  returned: [],
});

export const FULFILMENT_GATED_ORDER_STATUSES = Object.freeze(["confirmed", "processing", "shipped", "delivered"]);
export const SETTLED_PAYMENT_STATUSES = Object.freeze(["paid", "overpaid", "cod_collected"]);

export function isFulfilmentAllowed(order = {}) {
  if (order.paymentMethod === "cod") return true;
  return order.paymentStatus === "paid" || order.paymentStatus === "overpaid";
}

export function canTransitionOrderStatus(fromStatus, toStatus, context = {}) {
  if (!fromStatus || !toStatus || fromStatus === toStatus) {
    return { allowed: false, reason: "Invalid target order status." };
  }
  const allowedTargets = ORDER_STATUS_TRANSITIONS[fromStatus] || [];
  if (!allowedTargets.includes(toStatus)) {
    return {
      allowed: false,
      reason: `Cannot move from ${ORDER_STATUS_LABELS[fromStatus] || fromStatus} to ${ORDER_STATUS_LABELS[toStatus] || toStatus}.`,
    };
  }
  if (FULFILMENT_GATED_ORDER_STATUSES.includes(toStatus) && !isFulfilmentAllowed(context)) {
    return {
      allowed: false,
      reason: "Prepaid order payment must be verified (Paid/Overpaid) before confirming or shipping.",
    };
  }
  return { allowed: true };
}

export function getAllowedNextOrderStatuses(order = {}) {
  const targets = ORDER_STATUS_TRANSITIONS[order.orderStatus] || [];
  return targets.filter((status) => canTransitionOrderStatus(order.orderStatus, status, order).allowed);
}
