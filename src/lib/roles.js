const ADMIN_ROLES = new Set(["admin", "owner", "staff"]);

/** Collapse legacy elevated roles into the two roles supported by the app. */
export function normalizeRole(role) {
  return ADMIN_ROLES.has(String(role ?? "").trim().toLowerCase()) ? "admin" : "customer";
}

export function normalizeUserRole(user) {
  return user ? { ...user, role: normalizeRole(user.role) } : user;
}
