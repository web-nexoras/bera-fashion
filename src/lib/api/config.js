const configuredApiBaseUrl = process.env.API_BASE_URL;
export const API_BASE_URL = (configuredApiBaseUrl ?? "http://localhost:5000/api/v1").replace(/\/$/, "");
export const SESSION_ID_COOKIE = "bera_session_id";
export const AUTH_COOKIE = process.env.AUTH_COOKIE_NAME ?? "bera_auth";
export const API_TIMEOUT_MS = Number(process.env.API_TIMEOUT_MS) || 30000;

const DEFAULT_LOCAL_PORTS = [5000, 5001, 5002, 5003, 5004, 5005];
const CACHE_TTL_MS = 15000;
let cachedResolvedBaseUrl = null;
let cachedResolvedAt = 0;

function candidateBackendBases() {
    const extra = (process.env.API_BASE_URLS ?? "")
        .split(",")
        .map((item) => item.trim().replace(/\/$/, ""))
        .filter(Boolean);
    const ports = (process.env.API_FALLBACK_PORTS ?? "")
        .split(",")
        .map((p) => Number(p.trim()))
        .filter((p) => Number.isInteger(p) && p > 0);
    const localPorts = Array.from(new Set([...ports, ...DEFAULT_LOCAL_PORTS]));
    const localBases = localPorts.map((port) => `http://127.0.0.1:${port}/api/v1`);
    const ordered =
        process.env.NODE_ENV === "production"
            ? [API_BASE_URL, ...extra, ...localBases]
            : [...localBases, API_BASE_URL, ...extra];
    return Array.from(new Set(ordered.map((u) => u.replace(/\/$/, ""))));
}

async function isBeraBackend(baseUrl) {
    try {
        const res = await fetch(`${baseUrl}/health`, {
            method: "GET",
            signal: AbortSignal.timeout(800),
            cache: "no-store",
        });
        if (!res.ok) return false;
        const payload = await res.json().catch(() => null);
        return Boolean(
            payload &&
                (payload.service === "bera-fashion-api" ||
                    String(payload.message ?? "").includes("BERA FASHION"))
        );
    } catch {
        return false;
    }
}

export function invalidateBackendCache() {
    cachedResolvedBaseUrl = null;
    cachedResolvedAt = 0;
}

export async function resolveBackendBaseUrl() {
    const now = Date.now();
    if (cachedResolvedBaseUrl && now - cachedResolvedAt < CACHE_TTL_MS) {
        return cachedResolvedBaseUrl;
    }
    const candidates = candidateBackendBases();
    const isProdRemote =
        process.env.NODE_ENV === "production" &&
        configuredApiBaseUrl &&
        !/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\b/i.test(configuredApiBaseUrl);
    if (isProdRemote) {
        return API_BASE_URL;
    }
    const checks = await Promise.all(candidates.map((base) => isBeraBackend(base)));
    const matchedIndex = checks.findIndex(Boolean);
    if (matchedIndex !== -1) {
        cachedResolvedBaseUrl = candidates[matchedIndex];
        cachedResolvedAt = now;
        return cachedResolvedBaseUrl;
    }
    return API_BASE_URL;
}

export function apiPath(path) {
    return path.startsWith("/") ? path : `/${path}`;
}
export function backendUrl(path) {
    if (process.env.NODE_ENV === "production" && !process.env.API_BASE_URL) {
        throw new Error("API_BASE_URL must be configured in production.");
    }
    return `${API_BASE_URL}${apiPath(path)}`;
}
export async function resolvedBackendUrl(path) {
    const base = await resolveBackendBaseUrl();
    return `${base}${apiPath(path)}`;
}
