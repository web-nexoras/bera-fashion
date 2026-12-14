import api from "@/api/client.js";

const data = (request) => request.then((response) => response.data);

export const getMyOrders = () => data(api.get("/orders"));
export const getMyOrder = (id) => data(api.get(`/orders/my/${encodeURIComponent(id)}`));
export const cancelMyOrder = (id, payload) => data(api.post(`/orders/${encodeURIComponent(id)}/cancel`, payload));
export const trackOrder = (params) => data(api.get("/orders/track", { params }));

export const getPaymentConfig = () => data(api.get("/payments/config"));

export const checkout = (payload, idempotencyKey) =>
  data(
    api.post(
      "/orders/checkout",
      payload,
      idempotencyKey ? { headers: { "Idempotency-Key": idempotencyKey } } : undefined,
    ),
  );

export const initiateOrderPayment = (orderId, options = {}) => {
  const { idempotencyKey, gateway, paymentChannel, providerCode, paymentMethodLabel } = options;
  return data(
    api.post(
      "/payments/initiate",
      {
        orderId,
        ...(gateway ? { gateway } : {}),
        ...(paymentChannel ? { paymentChannel } : {}),
        ...(providerCode ? { providerCode } : {}),
        ...(paymentMethodLabel ? { paymentMethodLabel } : {}),
        ...(idempotencyKey ? { idempotencyKey } : {}),
      },
      idempotencyKey ? { headers: { "Idempotency-Key": idempotencyKey } } : undefined,
    ),
  );
};
