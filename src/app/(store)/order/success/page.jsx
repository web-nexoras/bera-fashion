import { OrderSuccessResult } from "@/components/store/order-success-result";

export default async function OrderSuccessPage({ searchParams }) {
  const params = await searchParams;
  const orderId = typeof params?.orderId === "string" ? params.orderId : "";
  const orderNumber = typeof params?.orderNumber === "string" ? params.orderNumber : "";
  return <OrderSuccessResult orderId={orderId} orderNumber={orderNumber} />;
}
