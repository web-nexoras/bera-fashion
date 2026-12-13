import { redirect } from "next/navigation";
import CheckoutPage from "@/features/shop/checkout/CheckoutPage";
import { getSession } from "@/lib/api/session";

export const dynamic = "force-dynamic";

export default async function CheckoutRoutePage() {
  const session = await getSession();
  if (!session || session.user?.isBlocked) {
    redirect("/sign-up?next=%2Fcheckout");
  }
  return <CheckoutPage />;
}
