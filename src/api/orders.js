import api from "@/api/client.js";

const data = (request) => request.then((response) => response.data);

export const getMyOrders = () => data(api.get("/orders"));
export const getMyOrder = (id) => data(api.get(`/orders/my/${encodeURIComponent(id)}`));
export const cancelMyOrder = (id, payload) => data(api.post(`/orders/${encodeURIComponent(id)}/cancel`, payload));
export const trackOrder = (params) => data(api.get("/orders/track", { params }));

export const getPaymentConfig = () => data(api.get("/payments/config"));
export const getShippingCharge = (district, area = "") =>
  data(api.get("/shipping/charge", { params: { district, ...(area ? { area } : {}) } }));

export const sendCodOtp = (phone) => data(api.post("/orders/cod-otp/send", { phone }));
export const verifyCodOtp = (phone, code) => data(api.post("/orders/cod-otp/verify", { phone, code }));

export const checkout = (payload, idempotencyKey) =>
  data(
    api.post(
      "/orders/checkout",
      payload,
      idempotencyKey ? { headers: { "Idempotency-Key": idempotencyKey } } : undefined,
    ),
  );

export const submitManualPayment = (formData) => data(api.post("/payments/manual/submit", formData));

export const correctManualTrxId = (orderId, trxId) =>
  data(api.patch(`/payments/manual/${encodeURIComponent(orderId)}/correct`, { trxId }));

export const changeOrderPaymentMethod = (orderId, paymentMethod) =>
  data(api.post(`/orders/${encodeURIComponent(orderId)}/change-payment-method`, { paymentMethod }));

export const softHideMyOrder = (orderId) =>
  data(api.patch(`/orders/${encodeURIComponent(orderId)}/hide`));

export const deleteMyCancelledOrder = (orderId, reason = "Deleted by customer") =>
  data(api.delete(`/orders/${encodeURIComponent(orderId)}`, { data: { reason } }));

export const adminVerifyOrderPayment = (orderId, payload) =>
  data(api.post(`/payments/admin/${encodeURIComponent(orderId)}/verify`, payload));

export const adminArchiveOrder = (orderId) =>
  data(api.patch(`/orders/admin/${encodeURIComponent(orderId)}/archive`));

export const adminRestoreOrder = (orderId) =>
  data(api.patch(`/orders/admin/${encodeURIComponent(orderId)}/restore`));

export const ownerDeleteOrder = (orderId, reason) =>
  data(api.delete(`/orders/admin/${encodeURIComponent(orderId)}`, { data: { reason } }));
