import { forwardAdminOrderBadgeRequest } from "@/lib/api/adminOrderProxy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(request, context) {
  const { id } = await context.params;
  return forwardAdminOrderBadgeRequest(
    request,
    "PATCH",
    `admin/orders/${encodeURIComponent(id)}/seen`,
  );
}
