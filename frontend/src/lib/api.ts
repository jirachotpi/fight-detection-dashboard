// API client with JWT token management
import { IS_DEMO_MODE, demoApi } from "@/lib/demoData";
import { localizeApiMessage } from "@/lib/i18nUtils";

export { IS_DEMO_MODE };

function getCurrentLang(): "th" | "en" {
  if (typeof window === "undefined") return "en";
  try {
    return localStorage.getItem("preferred_lang") === "th" ? "th" : "en";
  } catch {
    return "en";
  }
}

export function getApiBaseUrl(): string {
  if (IS_DEMO_MODE) {
    return "";
  }
  if (process.env.NEXT_PUBLIC_API_URL && !process.env.NEXT_PUBLIC_API_URL.includes("localhost")) {
    return process.env.NEXT_PUBLIC_API_URL;
  }
  if (typeof window !== "undefined") {
    const protocol = window.location.protocol;
    const hostname = window.location.hostname;
    // When on localhost or 127.0.0.1, direct connect to port 8000
    if (hostname === "localhost" || hostname === "127.0.0.1") {
      return `${protocol}//${hostname}:8000`;
    }
    // Remote / Tunnel / LAN access: use relative path through Next.js proxy rewrite
    return "";
  }
  return process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
}

export const API_BASE_URL = getApiBaseUrl();

function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("token");
}

export function setToken(token: string) {
  localStorage.setItem("token", token);
}

/**
 * Add the login token to a backend URL used directly by the browser
 * (<img>/<video> src, MJPEG streams, download links, sendBeacon). Those requests
 * cannot carry an Authorization header, and the backend rejects them without login.
 * Demo assets, data:/blob: URLs and external sites are returned unchanged.
 */
export function withAuthToken(url: string): string {
  if (!url || IS_DEMO_MODE) return url;
  if (/^(data:|blob:)/.test(url) || url.startsWith("/images/") || url.startsWith("/videos/")) return url;
  const base = getApiBaseUrl();
  if (/^https?:\/\//.test(url) && !(base && url.startsWith(base))) return url;
  const token = getToken();
  if (!token) return url;
  return `${url}${url.includes("?") ? "&" : "?"}token=${encodeURIComponent(token)}`;
}

/** Authorization header for direct fetch() calls that bypass request(). */
export function authHeaders(): Record<string, string> {
  const token = getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export function clearToken() {
  localStorage.removeItem("token");
  localStorage.removeItem("user");
}

async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getToken();
  const headers: HeadersInit = {
    ...(options.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const baseUrl = getApiBaseUrl();
  const lang = getCurrentLang();
  let res: Response;
  try {
    res = await fetch(`${baseUrl}${path}`, { ...options, headers });
  } catch {
    throw new Error(
      lang === "th"
        ? "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ Backend ได้ กรุณาตรวจสอบว่าเซิร์ฟเวอร์กำลังทำงานอยู่ที่ Port 8000"
        : "Cannot connect to backend server. Please verify the backend service is running on Port 8000."
    );
  }

  if (res.status === 401 && path !== "/api/auth/login") {
    clearToken();
    if (typeof window !== "undefined") {
      window.location.href = "/login";
    }
    throw new Error(
      lang === "th"
        ? "เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่อีกครั้ง"
        : "Session expired. Please sign in again."
    );
  }

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "" }));
    let errorMessage =
      lang === "th" ? "เกิดข้อผิดพลาดในการส่งคำขอ" : "Request failed";
    if (Array.isArray(err.detail)) {
      errorMessage = err.detail.map((e: any) => e.msg).join(", ");
    } else if (err.detail) {
      errorMessage = localizeApiMessage(String(err.detail), lang);
    } else if (res.status === 404) {
      errorMessage =
        lang === "th"
          ? "ไม่พบข้อมูลที่ร้องขอ (404 Not Found)"
          : "Requested resource not found (404 Not Found)";
    } else if (res.status === 403) {
      errorMessage =
        lang === "th"
          ? "คุณไม่มีสิทธิ์เข้าถึงส่วนนี้ (403 Forbidden)"
          : "Access denied (403 Forbidden)";
    } else if (res.status >= 500) {
      errorMessage =
        lang === "th"
          ? "เซิร์ฟเวอร์เกิดข้อผิดพลาดภายใน (500 Internal Server Error)"
          : "Internal server error (500)";
    }
    throw new Error(errorMessage);
  }

  if (res.status === 204) return null as T;
  return res.json();
}

// ─── Auth ──────────────────────────────────────────
const liveApi = {
  auth: {
    login: (username: string, password: string) =>
      request<{ access_token: string; user: import("@/types").User }>("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      }),
    me: () => request<import("@/types").User>("/api/auth/me"),
    changePassword: (currentPassword: string, newPassword: string) =>
      request<{ ok: boolean; message: string }>("/api/auth/change-password", {
        method: "POST",
        body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
      }),
  },

  // ─── Cameras ──────────────────────────────────────
  cameras: {
    list: () => request<import("@/types").Camera[]>("/api/cameras"),
    get: (id: string) => request<import("@/types").Camera>(`/api/cameras/${id}`),
    create: (data: Partial<import("@/types").Camera>) =>
      request<import("@/types").Camera>("/api/cameras", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    update: (id: string, data: Partial<import("@/types").Camera>) =>
      request<import("@/types").Camera>(`/api/cameras/${id}`, {
        method: "PUT",
        body: JSON.stringify(data),
      }),
    delete: (id: string) =>
      request<null>(`/api/cameras/${id}`, { method: "DELETE" }),
  },

  // ─── Incidents ─────────────────────────────────────
  incidents: {
    list: (params?: {
      page?: number;
      limit?: number;
      camera_id?: string;
      source_type?: string;
      start_date?: string;
      end_date?: string;
      reviewed?: boolean;
    }) => {
      const qs = new URLSearchParams();
      if (params?.page) qs.set("page", String(params.page));
      if (params?.limit) qs.set("limit", String(params.limit));
      if (params?.camera_id) qs.set("camera_id", params.camera_id);
      if (params?.source_type && params.source_type !== "all") qs.set("source_type", params.source_type);
      if (params?.start_date) qs.set("start_date", params.start_date);
      if (params?.end_date) qs.set("end_date", params.end_date);
      if (params?.reviewed !== undefined) qs.set("reviewed", String(params.reviewed));
      return request<import("@/types").IncidentListResponse>(`/api/incidents?${qs}`);
    },
    get: (id: string) => request<import("@/types").Incident>(`/api/incidents/${id}`),
    stats: () => request<import("@/types").Stats>("/api/incidents/stats"),
    review: (id: string, reviewed: boolean, note?: string) =>
      request<import("@/types").Incident>(`/api/incidents/${id}/review`, {
        method: "PATCH",
        body: JSON.stringify({ reviewed, review_note: note }),
      }),
    delete: (id: string) =>
      request<{ ok: boolean; message: string; id: string }>(`/api/incidents/${id}`, {
        method: "DELETE",
      }),
    resendEmail: (id: string) =>
      request<{ ok: boolean; message: string }>(`/api/incidents/${id}/resend-email`, {
        method: "POST",
      }),
    clearTest: () =>
      request<{ ok: boolean; message: string; deleted_count: number }>("/api/incidents/clear-test/all", {
        method: "DELETE",
      }),
    testVideo: (file: File, modelId?: string, threshold?: number) => {
      const form = new FormData();
      form.append("file", file);
      if (modelId) form.append("model_id", modelId);
      if (threshold) form.append("threshold", String(threshold));
      return request<{ total_fights: number; detections: unknown[]; duration_seconds: number }>(
        "/api/incidents/test",
        { method: "POST", body: form }
      );
    },
    getClipUrl: (clipPath?: string | null, download: boolean = false) => {
      if (!clipPath) return null;
      if (clipPath.startsWith("http")) return clipPath;
      const filename = clipPath.replace(/\\/g, "/").split("/").pop();
      return withAuthToken(`${getApiBaseUrl()}/api/incidents/clip/${filename}${download ? "?download=true" : ""}`);
    },
  },

  // ─── AI Models ────────────────────────────────────
  models: {
    list: () => request<import("@/types").AIModel[]>("/api/models"),
    active: () => request<import("@/types").AIModel>("/api/models/active"),
    activate: (id: string) =>
      request<import("@/types").AIModel>(`/api/models/${id}/activate`, { method: "POST" }),
    delete: (id: string) =>
      request<null>(`/api/models/${id}`, { method: "DELETE" }),
    // H-06 Fix: เพิ่มฟังก์ชัน upload เพื่อใช้ API client กลางแทน fetch ตรงๆ
    upload: (file: File, name: string, architecture: string, accuracy?: string) => {
      const form = new FormData();
      form.append("file", file);
      form.append("display_name", name);
      form.append("architecture", architecture);
      if (accuracy) form.append("accuracy", accuracy);
      return request<import("@/types").AIModel>("/api/models/upload", {
        method: "POST",
        body: form,
      });
    },
  },

  // ─── System Settings ──────────────────────────────
  system: {
    getSettings: () => request<import("@/types").SystemSettings>("/api/system/settings"),
    updateSettings: (data: Partial<import("@/types").SystemSettings> & { smtp_password?: string }) =>
      request<{ ok: boolean; message: string; settings: import("@/types").SystemSettings }>("/api/system/settings", {
        method: "PUT",
        body: JSON.stringify(data),
      }),
    testEmail: (recipient?: string) =>
      request<{ ok: boolean; message: string }>("/api/system/test-email", {
        method: "POST",
        body: JSON.stringify({ recipient }),
      }),
    getHealth: () => request<import("@/types").SystemHealth>("/api/system/health"),
  },

  // ─── Semantic Video Search ───────────────────────
  semantic: {
    listVideos: () => request<import("@/types").SemanticVideo[]>("/api/semantic/videos"),
    indexVideo: (data: { video_id: string; step_seconds?: number; max_duration_seconds?: number }) =>
      request<{ ok: boolean; message: string; video_id: string; filename: string }>("/api/semantic/index", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    getProgress: (videoId: string) =>
      request<{ status: string; progress_percent: number; message: string }>(`/api/semantic/progress/${videoId}`),
    search: (params?: { q?: string; video_id?: string; limit?: number }) => {
      const qs = new URLSearchParams();
      if (params?.q) qs.set("q", params.q);
      if (params?.video_id) qs.set("video_id", params.video_id);
      if (params?.limit) qs.set("limit", String(params.limit));
      return request<import("@/types").SemanticSearchResponse>(`/api/semantic/search?${qs}`);
    },
    getSegments: (videoId: string) =>
      request<import("@/types").SemanticSegment[]>(`/api/semantic/segments/${videoId}`),
    deleteIndex: (videoId: string) =>
      request<{ ok: boolean; message: string; deleted_count: number }>(`/api/semantic/index/${videoId}`, {
        method: "DELETE",
      }),
    getExportClipUrl: (videoId: string, startSec: number, duration: number = 15) => {
      const qs = new URLSearchParams({
        video_id: videoId,
        start_sec: String(startSec),
        duration: String(duration),
      });
      return withAuthToken(`${getApiBaseUrl()}/api/semantic/export-clip?${qs}`);
    },
  },
};

export const api: typeof liveApi = IS_DEMO_MODE ? (demoApi as typeof liveApi) : liveApi;
