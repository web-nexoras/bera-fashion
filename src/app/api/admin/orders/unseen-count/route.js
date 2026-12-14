import { forwardAdminOrderBadgeRequest } from "@/lib/api/adminOrderProxy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request) {
  return forwardAdminOrderBadgeRequest(request, "GET", "admin/orders/unseen-count");
}
