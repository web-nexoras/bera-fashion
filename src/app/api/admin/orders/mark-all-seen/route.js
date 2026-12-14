import { forwardAdminOrderBadgeRequest } from "@/lib/api/adminOrderProxy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(request) {
  return forwardAdminOrderBadgeRequest(request, "PATCH", "admin/orders/mark-all-seen");
}
