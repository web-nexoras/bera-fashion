import { redirect } from "next/navigation";

export default async function OrderSuccessPage({ searchParams }) {
  const params = await searchParams;
  const orderId = typeof params?.orderId === "string" ? params.orderId : "";
  if (orderId) {
    redirect(`/account/orders/${encodeURIComponent(orderId)}?placed=1&paid=1`);
  }
  redirect("/account/orders?paid=1");
}
